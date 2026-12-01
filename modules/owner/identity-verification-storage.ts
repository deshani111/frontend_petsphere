import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { chmod, lstat, mkdir, open, realpath, unlink } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";

export const OWNER_VERIFICATION_DOCUMENT_TYPES = ["nic_front", "nic_back", "selfie_with_nic"] as const;
export type OwnerVerificationDocumentType = (typeof OWNER_VERIFICATION_DOCUMENT_TYPES)[number];

export const MAX_OWNER_VERIFICATION_FILE_SIZE = 5 * 1024 * 1024;

const IMAGE_TYPES = {
  "image/jpeg": { extension: "jpg", signature: (data: Buffer) => data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff },
  "image/png": { extension: "png", signature: (data: Buffer) => data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  "image/webp": { extension: "webp", signature: (data: Buffer) => data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP" },
} as const;

type OwnerVerificationContentType = keyof typeof IMAGE_TYPES;

type StoredOwnerVerificationDocument = {
  storagePath: string;
  contentType: OwnerVerificationContentType;
};

type OwnerVerificationDocumentContents = {
  data: Buffer;
  contentType: OwnerVerificationContentType;
};

interface OwnerVerificationStorageProvider {
  save(ownerId: bigint, type: OwnerVerificationDocumentType, file: File): Promise<StoredOwnerVerificationDocument>;
  read(storagePath: string, ownerId: bigint, type: OwnerVerificationDocumentType): Promise<OwnerVerificationDocumentContents | null>;
  delete(storagePath: string, ownerId: bigint, type: OwnerVerificationDocumentType): Promise<void>;
}

export class OwnerVerificationFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OwnerVerificationFileError";
  }
}

export class OwnerVerificationStorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OwnerVerificationStorageConfigurationError";
  }
}

export function isOwnerVerificationDocumentType(value: string): value is OwnerVerificationDocumentType {
  return OWNER_VERIFICATION_DOCUMENT_TYPES.includes(value as OwnerVerificationDocumentType);
}

function isWithinDirectory(parent: string, candidate: string) {
  const relativePath = relative(parent, candidate);
  return relativePath === "" || (relativePath !== ".." && !relativePath.startsWith(`..${sep}`) && !isAbsolute(relativePath));
}

function getConfiguredLocalStorageDirectory() {
  const projectDirectory = resolve(/*turbopackIgnore: true*/ process.cwd());
  const defaultDirectory = resolve(/*turbopackIgnore: true*/ projectDirectory, "private_uploads", "owner_identity");
  const configuredDirectory = process.env.OWNER_IDENTITY_LOCAL_STORAGE_DIR?.trim();
  const directory = resolve(/*turbopackIgnore: true*/ projectDirectory, configuredDirectory || "private_uploads/owner_identity");
  const publicDirectory = resolve(/*turbopackIgnore: true*/ projectDirectory, "public");

  if (isWithinDirectory(publicDirectory, directory)) {
    throw new OwnerVerificationStorageConfigurationError("Owner identity storage must be outside the public directory.");
  }
  if (isWithinDirectory(projectDirectory, directory) && !isWithinDirectory(defaultDirectory, directory)) {
    throw new OwnerVerificationStorageConfigurationError(
      "When storing inside the project, use the ignored private_uploads/owner_identity directory.",
    );
  }

  return { directory, projectDirectory, defaultDirectory, publicDirectory };
}

async function ensureLocalStorageDirectory() {
  const configured = getConfiguredLocalStorageDirectory();
  await mkdir(configured.directory, { recursive: true, mode: 0o700 });

  const [directory, realProjectDirectory, realDefaultDirectory, realPublicDirectory] = await Promise.all([
    realpath(/*turbopackIgnore: true*/ configured.directory),
    realpath(/*turbopackIgnore: true*/ configured.projectDirectory),
    realpath(/*turbopackIgnore: true*/ configured.defaultDirectory).catch(() => configured.defaultDirectory),
    realpath(/*turbopackIgnore: true*/ configured.publicDirectory).catch(() => configured.publicDirectory),
  ]);

  if (isWithinDirectory(realPublicDirectory, directory)) {
    throw new OwnerVerificationStorageConfigurationError("Owner identity storage must be outside the public directory.");
  }
  if (isWithinDirectory(realProjectDirectory, directory) && !isWithinDirectory(realDefaultDirectory, directory)) {
    throw new OwnerVerificationStorageConfigurationError(
      "The configured owner identity directory must be outside the project or under private_uploads/owner_identity.",
    );
  }

  if (process.platform !== "win32") await chmod(directory, 0o700);
  return directory;
}

function inspectFile(file: File) {
  if (!Object.hasOwn(IMAGE_TYPES, file.type)) {
    throw new OwnerVerificationFileError("Choose a JPG, PNG, or WEBP image.");
  }
  if (file.size <= 0 || file.size > MAX_OWNER_VERIFICATION_FILE_SIZE) {
    throw new OwnerVerificationFileError("Each image must be between 1 byte and 5 MB.");
  }
  return IMAGE_TYPES[file.type as OwnerVerificationContentType];
}

function getStoragePathParts(storagePath: string, ownerId: bigint, type: OwnerVerificationDocumentType) {
  const match = /^(\d+)\/(nic_front|nic_back|selfie_with_nic)\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.(jpg|png|webp)$/i.exec(storagePath);
  if (!match || match[1] !== ownerId.toString() || match[2] !== type) {
    throw new OwnerVerificationFileError("Verification document was not found.");
  }
  return {
    ownerDirectory: match[1],
    storedType: match[2],
    fileName: `${match[3]}.${match[4]}`,
  };
}

async function getDocumentFilePath(storagePath: string, ownerId: bigint, type: OwnerVerificationDocumentType) {
  const { ownerDirectory, storedType, fileName } = getStoragePathParts(storagePath, ownerId, type);
  const rootDirectory = await ensureLocalStorageDirectory();
  const targetPath = resolve(rootDirectory, ownerDirectory, storedType, fileName);
  if (!isWithinDirectory(rootDirectory, targetPath)) {
    throw new OwnerVerificationFileError("Verification document was not found.");
  }

  const parentDirectory = await realpath(resolve(rootDirectory, ownerDirectory, storedType));
  if (!isWithinDirectory(rootDirectory, parentDirectory)) {
    throw new OwnerVerificationFileError("Verification document was not found.");
  }
  return resolve(parentDirectory, fileName);
}

const localFilesystemProvider: OwnerVerificationStorageProvider = {
  async save(ownerId, type, file) {
    const imageType = inspectFile(file);
    const data = Buffer.from(await file.arrayBuffer());
    if (!imageType.signature(data)) {
      throw new OwnerVerificationFileError("The file contents do not match the selected image type.");
    }

    const ownerDirectory = ownerId.toString();
    const fileName = `${randomUUID()}.${imageType.extension}`;
    const rootDirectory = await ensureLocalStorageDirectory();
    const targetDirectory = resolve(rootDirectory, ownerDirectory, type);
    await mkdir(targetDirectory, { recursive: true, mode: 0o700 });
    const realTargetDirectory = await realpath(targetDirectory);
    if (!isWithinDirectory(rootDirectory, realTargetDirectory)) {
      throw new OwnerVerificationStorageConfigurationError("Owner identity storage resolved outside its configured directory.");
    }
    if (process.platform !== "win32") await chmod(realTargetDirectory, 0o700);

    const targetPath = resolve(realTargetDirectory, fileName);
    const flags = constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW ?? 0);
    const handle = await open(/*turbopackIgnore: true*/ targetPath, flags, 0o600);
    try {
      await handle.writeFile(data);
    } catch (error) {
      await handle.close();
      await unlink(targetPath).catch(() => undefined);
      throw error;
    }
    await handle.close();

    return {
      storagePath: `${ownerDirectory}/${type}/${fileName}`,
      contentType: file.type as OwnerVerificationContentType,
    };
  },

  async read(storagePath, ownerId, type) {
    const filePath = await getDocumentFilePath(storagePath, ownerId, type).catch((error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null;
      throw error;
    });
    if (!filePath) return null;

    const pathInfo = await lstat(filePath).catch((error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null;
      throw error;
    });
    if (!pathInfo) return null;
    if (!pathInfo.isFile() || pathInfo.isSymbolicLink() || pathInfo.size <= 0 || pathInfo.size > MAX_OWNER_VERIFICATION_FILE_SIZE) {
      throw new OwnerVerificationFileError("Verification document was not found.");
    }

    const noFollow = constants.O_NOFOLLOW ?? 0;
    const handle = await open(filePath, constants.O_RDONLY | noFollow).catch((error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null;
      throw error;
    });
    if (!handle) return null;

    try {
      const fileInfo = await handle.stat();
      if (!fileInfo.isFile() || fileInfo.size <= 0 || fileInfo.size > MAX_OWNER_VERIFICATION_FILE_SIZE) {
        throw new OwnerVerificationFileError("Verification document was not found.");
      }
      const data = await handle.readFile();
      const extension = storagePath.slice(storagePath.lastIndexOf(".") + 1).toLowerCase();
      const imageType = Object.entries(IMAGE_TYPES).find(([, details]) => details.extension === extension);
      if (!imageType || !imageType[1].signature(data)) {
        throw new OwnerVerificationFileError("Verification document was not found.");
      }
      return { data, contentType: imageType[0] as OwnerVerificationContentType };
    } finally {
      await handle.close();
    }
  },

  async delete(storagePath, ownerId, type) {
    const filePath = await getDocumentFilePath(storagePath, ownerId, type).catch((error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null;
      throw error;
    });
    if (!filePath) return;
    const fileInfo = await lstat(filePath).catch((error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return null;
      throw error;
    });
    if (!fileInfo) return;
    if (!fileInfo.isFile() || fileInfo.isSymbolicLink()) {
      throw new OwnerVerificationFileError("Verification document was not found.");
    }
    await unlink(filePath);
  },
};

function getOwnerVerificationStorageProvider(): OwnerVerificationStorageProvider {
  const provider = process.env.OWNER_IDENTITY_STORAGE_PROVIDER?.trim() || "local";
  if (provider !== "local") {
    throw new OwnerVerificationStorageConfigurationError(
      `Owner identity storage provider "${provider}" is not configured.`,
    );
  }
  if (process.env.NODE_ENV === "production") {
    throw new OwnerVerificationStorageConfigurationError(
      "Local identity document storage is development-only; configure a private cloud provider before production use.",
    );
  }
  return localFilesystemProvider;
}

export async function saveOwnerVerificationDocument(
  ownerId: bigint,
  type: OwnerVerificationDocumentType,
  file: File,
) {
  return getOwnerVerificationStorageProvider().save(ownerId, type, file);
}

export async function getOwnerVerificationDocument(
  storagePath: string,
  ownerId: bigint,
  type: OwnerVerificationDocumentType,
) {
  return getOwnerVerificationStorageProvider().read(storagePath, ownerId, type);
}

export async function deleteOwnerVerificationDocument(
  storagePath: string,
  ownerId: bigint,
  type: OwnerVerificationDocumentType,
) {
  return getOwnerVerificationStorageProvider().delete(storagePath, ownerId, type);
}
