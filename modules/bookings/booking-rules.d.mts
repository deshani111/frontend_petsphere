export type ServiceDateMode = "range" | "session";
export function serviceDateMode(name: string, pricingUnit?: string | null): ServiceDateMode | null;
export function pricingUnitForService(name: string, pricingUnit?: string | null): string | null;
export function pricingBasisForService(name: string, basis: string): string;
export function inclusiveDayCount(startDate: string, endDate: string): number;
export function todayLocal(now?: Date): string;
