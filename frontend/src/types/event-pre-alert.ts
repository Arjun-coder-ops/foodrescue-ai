/** Planned surplus notice shared with kitchens before an event takes place. */
export interface EventPreAlert {
  id: string;
  eventName: string;
  eventAt: string;
  expectedMeals: number;
  pickupAddress: string;
  district: string;
  donorName: string;
  createdAt: string;
}

export type EventPreAlertDraft = Omit<
  EventPreAlert,
  "id" | "donorName" | "createdAt"
>;
