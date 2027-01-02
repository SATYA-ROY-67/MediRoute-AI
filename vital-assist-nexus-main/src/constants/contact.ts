// Public contact details, shown on the contact page and in the footer.
export const contact = {
  email: "mediroute.support@gmail.com",
  location: "Ludhiana, Punjab",
  // Latitude and longitude, for the globe.
  coordinates: [30.901, 75.857] as [number, number],
};

export const contactTopics = [
  { value: "hospital", label: "Hospital" },
  { value: "ambulance", label: "Ambulance" },
  { value: "blood_bank", label: "Blood bank" },
  { value: "technical", label: "Technical help" },
  { value: "other", label: "Something else" },
] as const;

export type ContactTopic = (typeof contactTopics)[number]["value"];
export const topicLabel = (v: string) => contactTopics.find((t) => t.value === v)?.label ?? v;
