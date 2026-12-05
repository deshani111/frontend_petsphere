"use client";

import { useEffect, useState } from "react";
import { readPetPolicy } from "../../lib/booking-eligibility";

const SPECIES = ["dog", "cat", "bird", "other"];
const LIMIT_FIELDS: { key: "maxWeight" | "minAge" | "maxAge"; label: string }[] = [
  { key: "maxWeight", label: "Maximum weight (kg)" },
  { key: "minAge", label: "Minimum age (years)" },
  { key: "maxAge", label: "Maximum age (years)" },
];

export function PetAcceptanceSettings() {
  const [species, setSpecies] = useState<string[]>([]);
  const [limits, setLimits] = useState<Record<string, string>>({});
  const [breeds, setBreeds] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      try {
        const response = await fetch("/api/sitter/pet-preferences", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Unable to load pet preferences.");
        if (!active) return;

        const policy = data.policy;
        setSpecies(policy?.species ?? []);
        setLimits(Object.fromEntries(
          LIMIT_FIELDS.map(({ key }) => [key, policy?.[key] == null ? "" : String(policy[key])]),
        ));
        setBreeds(policy?.excludedBreeds?.join(", ") ?? "");
      } catch (error) {
        if (active) {
          setMessage(error instanceof Error ? error.message : "Unable to load pet preferences.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPreferences();
    return () => {
      active = false;
    };
  }, []);

  async function save() {
    const policy = readPetPolicy({
      species,
      ...Object.fromEntries(
        Object.entries(limits)
          .filter(([, value]) => value !== "")
          .map(([key, value]) => [key, Number(value)]),
      ),
      excludedBreeds: breeds.split(",").map((breed) => breed.trim()).filter(Boolean),
    });
    if (!policy) {
      setMessage("Select at least one species and valid limits. Minimum age must not exceed maximum age.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/sitter/pet-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(policy),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Pet preferences could not be saved.");
      setMessage("Pet acceptance preferences saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Pet preferences could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 rounded-2xl border border-[#ece2db] bg-white p-6">
      <h2 className="text-base font-semibold text-[#a54840]">Accepted pets</h2>
      <p className="mt-2 text-xs text-[#81766e]">
        Choose species you accept for all your services. Optional limits apply to every selected pet. If you leave these blank, owners may still send requests, but you will need to review and confirm each booking.
      </p>
      <fieldset disabled={loading || busy} className="mt-4">
        <legend className="text-sm font-medium">Accepted species</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          {SPECIES.map((value) => (
            <label key={value} className="flex items-center gap-2 text-sm capitalize">
              <input
                type="checkbox"
                checked={species.includes(value)}
                onChange={() => setSpecies((current) =>
                  current.includes(value)
                    ? current.filter((item) => item !== value)
                    : [...current, value]
                )}
              />
              {value}
            </label>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {LIMIT_FIELDS.map(({ key, label }) => (
            <label key={key} className="text-xs">
              {label}
              <input
                type="number"
                min="0"
                step={key === "maxWeight" ? "0.1" : "1"}
                value={limits[key] ?? ""}
                placeholder="No limit"
                onChange={(event) => setLimits((current) => ({ ...current, [key]: event.target.value }))}
                className="mt-1 w-full rounded-lg border p-2"
              />
            </label>
          ))}
        </div>
        <label className="mt-4 block text-xs">
          Explicitly excluded breeds (comma-separated, optional)
          <input
            maxLength={1000}
            value={breeds}
            onChange={(event) => setBreeds(event.target.value)}
            className="mt-1 w-full rounded-lg border p-2"
          />
        </label>
        <button
          type="button"
          disabled={loading || busy}
          onClick={() => void save()}
          className="mt-4 rounded-lg bg-[#a54840] px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? "Saving…" : "Save pet preferences"}
        </button>
      </fieldset>
      {message && <p role="status" className="mt-3 text-xs text-[#a54840]">{message}</p>}
    </section>
  );
}
