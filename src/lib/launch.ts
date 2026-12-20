export const stages = {
  draft: "Draft",
  coming: "Coming soon",
  published: "Published",
  paused: "Paused",
  archived: "Archived",
};
export type Stage = keyof typeof stages;
export function stageOf(tour: { publication: string; isActive: boolean }): Stage {
  if (!tour.isActive && tour.publication === "published") return "archived";
  return Object.hasOwn(stages, tour.publication) ? (tour.publication as Stage) : "draft";
}
export function visible(stage: Stage) {
  return stage === "published" || stage === "coming";
}

export type LaunchDate = {
  id: number;
  day: string;
  listed: boolean;
  enabled: boolean;
  priced: boolean;
  paid: boolean;
  rooms: boolean;
  vehicle: boolean;
  overnight: boolean;
  lodging: boolean;
  holds: boolean;
  allotted: boolean;
};
export function missingSetup(d: LaunchDate, policy: boolean) {
  const issues: { label: string; anchor: string; required: boolean }[] = [];
  function add(label: string, anchor = "", required = true) {
    issues.push({ label, anchor, required });
  }
  if (!d.priced) add("Set fares", "#pricing");
  if (!d.rooms) add("Add room options", "#rooms");
  if (!d.vehicle) add("Assign a vehicle with seats", "#departure-vehicles");
  if (d.paid && !policy) add("Set payments and cancellation terms", "#payments");
  if ((d.overnight || d.holds) && !d.lodging)
    add("Review overnight stays", "#departure-hotel-stays", d.holds);
  else if (d.lodging && !d.allotted) add("Review room allotments", "#departure-hotel-stays", d.holds);
  return issues;
}
