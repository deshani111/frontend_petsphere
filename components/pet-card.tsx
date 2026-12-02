
"use client";

import React from "react";
import Link from "next/link";
import { CalendarDays, PawPrint, Pencil, Trash2 } from "lucide-react";

type PetCardProps = {
  image?: string;
  name: string;
  type?: string;
  breed?: string;
  age?: string | number;
  onEdit?: () => void;
  onDelete?: () => void;
  onCardClick?: () => void;
  href?: string;
  variant?: "default" | "dashboard";
};

function formatAge(age: string | number) {
  if (typeof age !== "number") return age;

  return `${age} ${age === 1 ? "year" : "years"} old`;
}

export default function PetCard({
  image,
  name,
  type,
  breed,
  age,
  onEdit,
  onDelete,
  onCardClick,
  href,
  variant = "default",
}: PetCardProps) {
  const isDashboardCard = variant === "dashboard";

  const cardClass = `relative flex h-full flex-col overflow-hidden transition ${
    isDashboardCard
      ? "group min-h-76 rounded-[22px] border border-white bg-white p-2.5 shadow-[0_10px_30px_rgba(76,53,58,.08)] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_rgba(76,53,58,.14)]"
      : "group min-h-[350px] rounded-[28px] border border-[#eee2de] bg-white p-0 shadow-[0_8px_24px_rgba(70,46,42,.06)] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(70,46,42,.12)]"
  }${onCardClick ? " cursor-pointer" : ""}`;

  const imageClass = `relative w-full shrink-0 overflow-hidden bg-gray-100 ${
    isDashboardCard
      ? "mb-3 aspect-[1.28/1] rounded-[17px]"
      : "mb-0 aspect-[1.4/1] rounded-t-[28px]"
  }`;

  const petImage = image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image}
      alt={name}
      className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
    />
  ) : (
    <div
      className={`flex h-full w-full flex-col items-center justify-center gap-2 text-sm ${
        isDashboardCard
          ? "ps-text-muted"
          : "bg-gradient-to-br from-[#fff5f1] via-[#f9eeeb] to-[#f1e4df] text-[#a97970]"
      }`}
    >
      <PawPrint size={isDashboardCard ? 22 : 30} strokeWidth={1.5} />
      <span className={isDashboardCard ? "" : "text-xs font-medium"}>
        Photo coming soon
      </span>
    </div>
  );

  return (
    <article onClick={onCardClick} className={cardClass}>
      <div className={imageClass}>
        {href ? (
          <Link href={href} className="block h-full w-full">
            {petImage}
          </Link>
        ) : (
          petImage
        )}

        {isDashboardCard && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-slate-950/25 to-transparent"
          />
        )}

        <div
          className={`absolute left-3 top-3 rounded-full border border-white/80 bg-white/90 text-[10px] font-semibold ps-text-primary shadow-sm backdrop-blur-md ${
            isDashboardCard ? "px-2.5 py-1.5" : "px-3.5 py-2"
          }`}
        >
          {type || "Pet"}
        </div>
      </div>

      <div
        className={`flex-1 ${
          isDashboardCard ? "mb-3 px-1" : "mb-0 px-5 pb-4 pt-4"
        }`}
      >
        <div className="flex items-center justify-between">
          {href ? (
            <Link href={href} className="hover:underline">
              <h3
                className={`${
                  isDashboardCard ? "text-[15px] tracking-tight" : "text-xl tracking-tight"
                } font-bold ps-text-default`}
              >
                {name}
              </h3>
            </Link>
          ) : (
            <h3
              className={`${
                isDashboardCard ? "text-[15px] tracking-tight" : "text-xl tracking-tight"
              } font-bold ps-text-default`}
            >
              {name}
            </h3>
          )}
        </div>

        {isDashboardCard ? (
          <p className="mt-1 text-[10px] text-slate-500">
            {breed || "Unknown"} · {type || "Pet"}
            {age !== undefined
              ? ` · ${formatAge(age)}`
              : ""}
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-sm text-slate-500">
              {breed || "Unknown breed"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff3f0] px-2.5 py-1.5 text-xs font-medium text-[#9b4944]">
                <PawPrint size={12} />
                {type || "Pet"}
              </span>
              {age !== undefined ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f4f3] px-2.5 py-1.5 text-xs font-medium text-slate-600">
                  <CalendarDays size={12} />
                  {formatAge(age)}
                </span>
              ) : null}
            </div>
          </>
        )}
      </div>

      <div
        className={`mt-auto flex items-center gap-2 ${
          isDashboardCard
            ? "px-0.5 border-t border-slate-100 pt-2.5"
            : "border-t border-[#f1e8e5] px-4 py-3.5"
        }`}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit?.();
          }}
          className={`flex min-h-11 items-center justify-center gap-2 px-4 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a13d3f] ${
            isDashboardCard
              ? "w-1/2 rounded-xl bg-[#fff3f1] ps-text-primary hover:bg-[#ffe5e1]"
              : "flex-1 rounded-xl border border-[#eadbd7] bg-[#fffaf8] text-[#654744] shadow-sm hover:border-[#d7b4ad] hover:bg-white hover:shadow-md"
          }`}
          aria-label={`Edit ${name}`}
        >
          <Pencil size={15} aria-hidden="true" />
          Edit
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onDelete?.();
          }}
          className={`flex min-h-11 items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a13d3f] ${
            isDashboardCard
              ? "w-1/2 rounded-xl bg-slate-50 text-slate-500 transition hover:bg-rose-50 hover:text-[#b24c54]"
              : "pet-card-delete size-11 shrink-0 rounded-xl border border-[#f0d7d5] bg-[#fff5f4] text-[#a13d3f] hover:border-[#b24c54]"
          }`}
          aria-label={`Delete ${name}`}
          title={`Delete ${name}`}
        >
          <Trash2 size={15} aria-hidden="true" />
          {isDashboardCard ? "Delete" : null}
        </button>
      </div>
    </article>
  );
}
