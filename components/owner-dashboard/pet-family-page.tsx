
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  PawPrint,
  Search,
  SlidersHorizontal,
  Tags,
} from "lucide-react";

import PetsGrid from "../pets-grid";
import { SkeletonCard } from "../shared/skeleton";
import { type ApiPet, getApiMessage } from "../../lib/pet-api";

type PetCategory = "all" | "dogs" | "cats" | "birds" | "other";

const categoryMatches: Record<
  Exclude<PetCategory, "all" | "other">,
  RegExp
> = {
  dogs: /dog|canine/i,
  cats: /cat|feline/i,
  birds: /bird|avian/i,
};

function getCategory(
  pet: ApiPet
): Exclude<PetCategory, "all"> | null {
  const species = pet.species?.trim() ?? "";

  if (!species) return null;

  for (const category of ["dogs", "cats", "birds"] as const) {
    if (categoryMatches[category].test(species)) {
      return category;
    }
  }

  return "other";
}

function toPetCardItem(pet: ApiPet) {
  return {
    id: pet.pet_id,
    name: pet.pet_name,
    image: pet.photo || undefined,
    type: pet.species || "Pet",
    breed: pet.breed || "Unknown",
    age: pet.age ?? undefined,
  };
}

function formatBookingDate(value: string | null) {
  if (!value) return "No upcoming bookings scheduled";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "No upcoming bookings scheduled";
  }

  return `Next: ${new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date)}`;
}

export function PetFamilyPage({
  upcomingBookingCount,
  nextBookingDate,
}: {
  upcomingBookingCount: number;
  nextBookingDate: string | null;
}) {
  const [pets, setPets] = useState<ApiPet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [category, setCategory] = useState<PetCategory>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "name">("recent");

  const loadPets = useCallback(async () => {
    try {
      const response = await fetch("/api/pets", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(await getApiMessage(response));
      }

      setPets(await response.json());
      setError("");
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load pets. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadPets();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [loadPets]);

  const species = useMemo(
    () =>
      Array.from(
        new Set(
          pets
            .map((pet) => pet.species?.trim())
            .filter((value): value is string => Boolean(value))
        )
      ).sort((a, b) => a.localeCompare(b)),
    [pets]
  );

  const categoryCounts = useMemo(
    () => ({
      all: pets.length,
      dogs: pets.filter((pet) => getCategory(pet) === "dogs").length,
      cats: pets.filter((pet) => getCategory(pet) === "cats").length,
      birds: pets.filter((pet) => getCategory(pet) === "birds").length,
      other: pets.filter((pet) => getCategory(pet) === "other").length,
    }),
    [pets]
  );

  const visiblePets = useMemo(
    () =>
      pets
        .filter(
          (pet) =>
            category === "all" || getCategory(pet) === category
        )
        .filter((pet) =>
          `${pet.pet_name} ${pet.species ?? ""} ${pet.breed ?? ""}`
            .toLowerCase()
            .includes(search.trim().toLowerCase())
        )
        .sort((a, b) =>
          sort === "name"
            ? a.pet_name.localeCompare(b.pet_name)
            : new Date(b.created_date).getTime() -
              new Date(a.created_date).getTime()
        ),
    [pets, category, search, sort]
  );

  const resetFilters = () => {
    setCategory("all");
    setSearch("");
  };

  const categoryOptions: Array<{
    key: PetCategory;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "All", count: categoryCounts.all },
    { key: "dogs", label: "Dogs", count: categoryCounts.dogs },
    { key: "cats", label: "Cats", count: categoryCounts.cats },
    { key: "birds", label: "Birds", count: categoryCounts.birds },
    ...(categoryCounts.other > 0
      ? [
          {
            key: "other" as const,
            label: "Other",
            count: categoryCounts.other,
          },
        ]
      : []),
  ];

  const formattedPetCount = pets.length.toString().padStart(2, "0");


  const handleDelete = async (petId: string) => {
    const response = await fetch(
      `/api/pets/${encodeURIComponent(petId)}`,
      { method: "DELETE" }
    );

    if (!response.ok) {
      throw new Error(await getApiMessage(response));
    }

    await loadPets();
  };

  return (
    <main className="ps-page min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-7xl">
        <header className="relative mb-7 overflow-hidden rounded-3xl border border-[#f0dfda] bg-gradient-to-br from-white via-[#fffaf8] to-[#fbe9e4] p-6 shadow-[0_12px_35px_rgba(87,48,42,.06)] sm:p-8">
          <div aria-hidden="true" className="absolute -right-10 -top-20 size-64 rounded-full bg-[#f7ded6]/60 blur-2xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4">
              <h1 className="text-3xl font-bold tracking-tight text-[#302323] sm:text-4xl">
                My Pet Family
              </h1>
              {!isLoading && !error && (
                <span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-3 py-1.5 text-xs font-semibold text-[#6e5651] shadow-sm">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  {pets.length} {pets.length === 1 ? "companion" : "companions"} registered
                </span>
              )}
            </div>
            <Link
              href="/owner/pets/add"
              className="ps-btn ps-btn--primary min-h-12 shrink-0 rounded-xl px-5 shadow-[0_8px_18px_rgba(161,61,63,.18)]"
            >
              <PawPrint size={16} />
              Add a pet
            </Link>
          </div>
        </header>

        {/* Summary Cards */}
        <section
          aria-label="Pet family summary"
          className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          <article className="ps-card group flex min-h-28 items-center gap-4 rounded-2xl border-[#eee2de] p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#fff0ec] text-[#a13d3f] transition group-hover:scale-105">
              <PawPrint size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[.12em] text-slate-500">
                Pet companions
              </p>
              <p className="mt-1.5 text-2xl font-bold leading-none tracking-tight text-slate-800">
                {isLoading || error ? "—" : formattedPetCount}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                All your loved ones in one place
              </p>
            </div>
          </article>

          <article className="ps-card group flex min-h-28 items-center gap-4 rounded-2xl border-[#eee2de] p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#eef5f1] text-emerald-700 transition group-hover:scale-105">
              <Tags size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[.12em] text-slate-500">
                Species represented
              </p>
              <p className="mt-1.5 text-2xl font-bold leading-none tracking-tight text-slate-800">
                {isLoading || error ? "—" : species.length}
              </p>
              <p className="mt-1.5 truncate text-xs text-slate-500">
                {isLoading
                  ? "Loading species…"
                  : error
                    ? "Could not load species"
                    : species.length
                      ? species.join(" · ")
                      : "No species recorded yet"}
              </p>
            </div>
          </article>

          <article className="ps-card group flex min-h-28 items-center gap-4 rounded-2xl border-[#eee2de] p-5 transition hover:-translate-y-0.5 hover:shadow-md sm:col-span-2 xl:col-span-1">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#f2effa] text-violet-700 transition group-hover:scale-105">
              <CalendarDays size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[.12em] text-slate-500">
                Upcoming bookings
              </p>
              <p className="mt-1.5 text-2xl font-bold leading-none tracking-tight text-slate-800">
                {upcomingBookingCount}
              </p>
              <p className="mt-1.5 truncate text-xs text-slate-500">
                {formatBookingDate(nextBookingDate)}
              </p>
            </div>
          </article>
        </section>

        {/* Search, filters, and pet cards share one panel */}
        <section
          aria-label="Pet family management"
          className="mb-6 overflow-hidden rounded-3xl border border-[#efdfda] bg-white shadow-[0_12px_30px_rgba(70,46,42,.06)]"
        >
          <div
            aria-label="Filter and search pets"
            className="border-b border-[#eee4e1] bg-gradient-to-r from-[#fffaf8] to-white px-4 py-4 sm:px-6"
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              {/* Category Filters */}
              <div
                role="group"
                aria-label="Filter pets by species"
                className="flex w-fit max-w-full min-w-0 items-center gap-1 overflow-x-auto rounded-2xl border border-[#eee4e1] bg-[#f8f4f2] p-1"
              >
                {categoryOptions.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setCategory(option.key)}
                    aria-pressed={category === option.key}
                    className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a13d3f] ${
                      category === option.key
                        ? "bg-[#a13d3f] text-white shadow-[0_3px_9px_rgba(112,43,45,.2)]"
                        : "text-[#665451] hover:bg-white hover:text-[#302323]"
                    }`}
                  >
                    {option.label}
                    <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs leading-none ${
                      category === option.key
                        ? "bg-white/15 text-white"
                        : "bg-[#eee7e4] text-[#74635f]"
                    }`}>
                      {option.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Search and Sorting */}
              <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center xl:w-auto">
                <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[#e9dfdc] bg-white px-3 text-[#806d68] shadow-sm transition focus-within:border-[#c98e88] focus-within:ring-4 focus-within:ring-[#a13d3f]/[.08] sm:w-64 sm:flex-none xl:w-72">
                  <Search size={17} aria-hidden="true" />

                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search pets by name..."
                    aria-label="Search pets by name"
                    className="min-w-0 flex-1 bg-transparent text-sm text-[#302323] outline-none placeholder:text-[#9b8984]"
                  />
                </label>

                <label className="flex h-11 min-w-0 items-center gap-2 rounded-xl border border-[#e9dfdc] bg-white px-3 text-[#806d68] shadow-sm transition hover:border-[#d8c3be] focus-within:border-[#c98e88] focus-within:ring-4 focus-within:ring-[#a13d3f]/[.08]">
                  <SlidersHorizontal size={16} aria-hidden="true" />

                  <select
                    value={sort}
                    onChange={(event) =>
                      setSort(event.target.value as "recent" | "name")
                    }
                    aria-label="Sort pets"
                    className="min-w-0 cursor-pointer bg-transparent text-sm font-semibold text-[#493936] outline-none"
                  >
                    <option value="recent">Recently Added</option>
                    <option value="name">Name A–Z</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 lg:p-6">

        {/* Error Message */}
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            {error}
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                setError("");
                void loadPets();
              }}
              className="ml-3 font-semibold underline underline-offset-2"
            >
              Try again
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {isLoading && (
          <div
            className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
            role="status"
            aria-label="Loading pets"
          >
            {Array.from({ length: 3 }, (_, index) => (
              <SkeletonCard image={false} key={index} />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !error && pets.length === 0 && (
          <div className="ps-card mb-5 rounded-2xl border-dashed p-8 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fff0ec] text-[#a13d3f]">
              <PawPrint size={24} />
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-800">A new best friend starts here</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your pet family is ready to grow. Use the Add a pet button above to create your first profile.
            </p>
          </div>
        )}

        {/* No Search Results */}
        {!isLoading &&
          !error &&
          visiblePets.length === 0 &&
          pets.length > 0 && (
            <div className="ps-card rounded-2xl p-12 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500">
                <Search size={21} />
              </span>
              <h2 className="mt-4 text-base font-semibold text-slate-800">
                No matching pets found.
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Try another name or species filter.
              </p>

              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 text-sm font-semibold ps-text-primary hover:underline"
              >
                Clear filters
              </button>
            </div>
          )}

        {/* Pet Grid */}
        {!isLoading &&
          !error &&
          (visiblePets.length > 0 || pets.length === 0) && (
            <PetsGrid
              pets={visiblePets.map(toPetCardItem)}
              onDelete={handleDelete}
            />
          )}

          </div>
        </section>
      </div>
    </main>
  );
}
