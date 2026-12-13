export function passengerNeedsSeat(passengerType: string, childFeeEnabledAtBooking: boolean) {
  return passengerType === "ADULT" || (passengerType === "CHILD" && childFeeEnabledAtBooking);
}
