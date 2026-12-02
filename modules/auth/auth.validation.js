const roleMap = {
  owner: "pet_owner",
  sitter: "pet_sitter",
  pet_owner: "pet_owner",
  pet_sitter: "pet_sitter",
};

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhoneNumber(phoneNumber) {
  return /^[+0-9()\-\s]{8,20}$/.test(phoneNumber);
}

export function isValidPassword(password) {
  return (
    password.length >= 8 &&
    password.length <= 16 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password)
  );
}

export function isPasswordSameAsEmail(password, email) {
  return password.trim().toLowerCase() === email;
}

export function normalizeRole(role) {
  const normalizedRole = role.toLowerCase();
  return roleMap[normalizedRole] || "";
}
