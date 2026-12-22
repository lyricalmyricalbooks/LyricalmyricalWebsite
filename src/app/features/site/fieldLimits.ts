// The longest value each customer field may hold. firestore.rules (addressOk, guestCustomerOk, customers) refuses the
// whole order or profile when one is longer, so the boxes stop there instead (`maxLength`). fieldLimits.test.ts keeps
// the two in step.
export const FIELD_MAX = {
  name: 200, email: 254, phone: 60, street: 300, unit: 100, city: 120, state: 120, zip: 40, country: 80,
} as const;
