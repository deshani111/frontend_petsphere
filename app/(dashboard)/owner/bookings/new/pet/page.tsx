"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, PawPrint } from "lucide-react";
import BookingSummary from "../components/booking-summary";
import { BookingStepLink, useBooking } from "../components/booking-context";

export default function SelectPetPage() {
  const { draft,setDraft,pets,addPet } = useBooking();
  const needsSitterConfirmation = pets.some(
    (pet) => pet.eligibility.reasonCode === "PREFERENCES_UNCONFIGURED",
  );
  function togglePet(id:string){setDraft({petIds:draft.petIds.includes(id)?draft.petIds.filter(item=>item!==id):[...draft.petIds,id]});}
  return (
    <div className="booking-content-grid">
      <section className="min-w-0">
        <h1 className="text-[21px] font-bold">
          Select your companion
        </h1>

        <p className="mb-4 mt-1 text-sm text-[#7c7071]">
          Choose one or more pets for this booking.
        </p>

        {needsSitterConfirmation && (
          <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            This sitter hasn&apos;t configured accepted pets yet. Your booking request will be sent for the sitter to review and confirm.
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {pets.map((pet) => {
              const petId = String(pet.pet_id);
              const selected = pet.eligibility.eligible&&draft.petIds.includes(petId);

              return (
                <button
                  key={pet.pet_id}
                  type="button"
                  disabled={!pet.eligibility.eligible} aria-describedby={!pet.eligibility.eligible?"pet-reason-"+petId:undefined} aria-pressed={selected}
                  onClick={() => togglePet(petId)}
                  className={`disabled:bg-[#f4f4f4] disabled:border-[#dedede] disabled:text-[#737373] disabled:cursor-not-allowed min-h-37.5 rounded-[11px] border bg-white p-3 text-center transition ${
                    selected
                      ? "border-[#A13D3F] ring-1 ring-[#A13D3F]"
                      : "border-[#f0dfdd] hover:border-[#DCC0BF]"
                  }`}
                >
                  {pet.photo ? (
                    <img
                      className={(pet.eligibility.eligible?"":"grayscale ")+"mx-auto h-14 w-14 rounded-full object-cover"}
                      src={pet.photo}
                      alt={pet.pet_name}
                    />
                  ) : (
                    <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#fff0ef] text-xl">
                      <PawPrint size={24} aria-hidden="true" />
                    </span>
                  )}

                  <strong className="mt-2 block text-[12px]">
                    {pet.pet_name}
                  </strong>

                  <span className="text-[10px] text-[#655a5b]">
                    {pet.breed || pet.species || "Pet"}{pet.age!=null?" · "+pet.age+" years":""}
                  </span>

                  {!pet.eligibility.eligible&&<p id={"pet-reason-"+petId} className="mt-2 text-[11px] leading-relaxed text-[#656565]">{pet.eligibility.reasonMessage}</p>}
                  {selected ? (
                    <span className="mt-1 block text-[9px] font-semibold text-[#A13D3F]">
                      <Check size={11} className="mr-0.5 inline" aria-hidden="true" />
                      Selected
                    </span>
                  ) : null}
                </button>
              );
            })}

          {(
            <button type="button" onClick={()=>void addPet()}
              className="grid min-h-37.5 place-items-center rounded-[11px] border border-dashed border-[#e7b4ad] bg-white p-3 text-center text-sm text-[#A13D3F] transition hover:bg-[#fff8f7]"
            >
              + Add another pet
            </button>
          )}
        </div>

        {pets.length === 0 && (
            <p className="mt-3 text-sm text-[#7c7071]">
              You haven&apos;t added any pets yet.
              Add a pet before continuing.
            </p>
          )}

        <div className="mt-4 flex items-center justify-between border-t border-[#efdcda] pt-3">
          <Link
            href="/owner/bookings"
            className="text-sm text-[#A13D3F]"
          >
            Cancel
          </Link>

          <div className="flex gap-3">
            <BookingStepLink
              className="rounded-lg border border-[#DCC0BF] px-3 py-2 text-sm text-[#A13D3F]"
            >
              <ArrowLeft size={14} className="mr-1 inline" aria-hidden="true" />
              Previous
            </BookingStepLink>

            {draft.petIds.length ? (
              <BookingStepLink step="dates"
                className="rounded-lg bg-[#A13D3F] px-4 py-2 text-sm font-bold text-white"
              >
                Next <ArrowRight size={14} className="ml-1 inline" aria-hidden="true" />
              </BookingStepLink>
            ) : (
              <span className="pointer-events-none rounded-lg bg-[#e8c9c6] px-4 py-2 text-sm text-white">
                Select a pet
              </span>
            )}
          </div>
        </div>
      </section>

      <BookingSummary />
    </div>
  );
}