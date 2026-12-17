/* Companions — the people the person is travelling with, as the person named them, and
   where each one's ticket is to go. Feeds U14 (companion-ticket-transfer): one ticket per
   named companion, delivered to the recipient the person gave.

   `recipient` is a way of reaching the companion the person already has: the companion
   needs no account of their own. `canReceive: false` is a companion who cannot receive a
   ticket at all — the person is told before paying. `deliveryFails` is the ticket that
   cannot be delivered after the payment has gone through: the same branch, told after. */

const MOCK_COMPANIONS = [
  {
    name: "Giulio Bicci",
    relation: "figlio",
    recipient: "+39 345 112 0088",
    canReceive: true
  },
  {
    name: "Marta Bicci",
    relation: "figlia",
    recipient: "marta.bicci@example.com",
    canReceive: true,
    deliveryFails: true
  },
  {
    name: "Paolo Bicci",
    relation: "marito",
    recipient: "+39 340 778 2210",
    canReceive: true
  },
  {
    name: "Elide Ferrari",
    relation: "madre",
    recipient: null,
    canReceive: false,
    cannotReceiveReason: "non ha un telefono su cui ricevere il biglietto"
  }
];
