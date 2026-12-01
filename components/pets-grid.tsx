
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PetCard from "./pet-card";

type PetItem = {
  id: string;
  name: string;
  image?: string;
  type?: string;
  breed?: string;
  age?: string | number;
};

export default function PetsGrid({
  pets,
  onDelete,
}: {
  pets: PetItem[];
  onDelete: (petId: string) => Promise<void>;
}) {
  const router = useRouter();

  const [deleteTarget, setDeleteTarget] = useState<PetItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const handleEdit = (petId: string) => {
    const pet = pets.find((item) => item.id === petId);

    if (pet) {
      router.push(`/owner/pets/${pet.id}/edit`);
    }
  };

  const openDeleteDialog = (petId: string) => {
    const pet = pets.find((item) => item.id === petId) || null;

    setDeleteError("");
    setDeleteTarget(pet);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);
    setDeleteError("");

    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Could not delete pet. Please try again."
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {pets.map((p) => (
          <PetCard
            key={p.id}
            image={p.image}
            name={p.name}
            type={p.type}
            breed={p.breed}
            age={p.age}
            href={`/owner/pets/${p.id}`}
            onEdit={() => handleEdit(p.id)}
            onDelete={() => openDeleteDialog(p.id)}
          />
        ))}

      </div>

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-pet-title"
            className="ps-panel w-full max-w-md p-6"
          >
            <h3
              id="delete-pet-title"
              className="text-lg font-semibold ps-text-default"
            >
              Delete pet?
            </h3>

            <p className="mt-2 text-sm leading-6 ps-text-muted">
              Are you sure you want to delete{" "}
              <span className="font-semibold ps-text-danger">
                {deleteTarget.name}
              </span>
              ?
            </p>

            {deleteError ? (
              <p role="alert" className="mt-2 text-xs ps-text-danger">
                {deleteError}
              </p>
            ) : null}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="ps-btn ps-btn--outline min-h-10 px-4 font-medium"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="ps-btn ps-btn--danger min-h-10 px-4 font-medium"
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
