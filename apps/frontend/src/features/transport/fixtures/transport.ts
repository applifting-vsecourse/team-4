import {
  eventTransportSchema,
  type EventTransport,
  type Trip,
} from "@/features/transport/api/transportSchemas"

// Preview data, parsed with the API schema so it can't drift from the
// contract. Term ids match the event fixtures.

const uuid = (n: number) => `0190c0de-0000-7000-8000-${String(n).padStart(12, "0")}`

const NO_TRIP = (date: string): Trip => ({
  date,
  own: 0,
  shared: 0,
  unanswered: 0,
  travellers: [],
})

/**
 * The open summer camp: Turnus 1 goes there mostly by bus, back half by the
 * parents; Turnus 2 has nobody confirmed yet. Anna has boarded the bus there.
 */
export const EVENT_TRANSPORT: EventTransport = eventTransportSchema.parse({
  terms: [
    {
      id: uuid(101),
      label: "Turnus 1",
      startDate: "2027-07-04",
      endDate: "2027-07-17",
      there: {
        date: "2027-07-04",
        own: 1,
        shared: 3,
        unanswered: 1,
        travellers: [
          {
            registrationId: uuid(601),
            firstName: "Eliška",
            lastName: "Dvořáková",
            phone: "+420601234501",
            note: "Přistoupí v Brně",
            isBoarded: false,
          },
          {
            registrationId: uuid(602),
            firstName: "Anna",
            lastName: "Nováková",
            phone: "+420601234567",
            note: "",
            isBoarded: true,
          },
          {
            registrationId: uuid(603),
            firstName: "Tomáš",
            lastName: "Svoboda",
            phone: "+420601234502",
            note: "Cestuje s mladším bratrem",
            isBoarded: false,
          },
        ],
      },
      back: {
        date: "2027-07-17",
        own: 2,
        shared: 2,
        unanswered: 1,
        travellers: [
          {
            registrationId: uuid(601),
            firstName: "Eliška",
            lastName: "Dvořáková",
            phone: "+420601234501",
            note: "",
            isBoarded: false,
          },
          {
            registrationId: uuid(602),
            firstName: "Anna",
            lastName: "Nováková",
            phone: "+420601234567",
            note: "Vystoupí v Pardubicích",
            isBoarded: false,
          },
        ],
      },
    },
    {
      id: uuid(102),
      label: "Turnus 2",
      startDate: "2027-08-01",
      endDate: "2027-08-14",
      there: NO_TRIP("2027-08-01"),
      back: NO_TRIP("2027-08-14"),
    },
  ],
})

const LONG_TRAVELLERS = [
  [
    "Marie-Kristýna",
    "Procházková-Dvořáková",
    "Nastoupí v Pardubicích na hlavním nádraží u pokladen, s ní i mladší bratr.",
  ],
  ["Maximilián", "Hrubý z Jelení", ""],
  ["Tereza", "Svobodová", "Přiveze ji babička na nádraží."],
  ["Anna", "Veselá", ""],
  ["Petr", "Novák", "Má s sebou kolo."],
  ["Ondřej", "Marek", ""],
  ["Lukáš", "Pospíšil", "Nastupuje v Hradci Králové."],
  ["Tomáš", "Král", ""],
].map(([firstName, lastName, note], index) => ({
  registrationId: uuid(650 + index),
  firstName,
  lastName,
  // The first one has a long foreign number.
  phone: index === 0 ? "+491701234567890" : `+42060123456${index}`,
  note,
  isBoarded: index % 3 === 0,
}))

/**
 * Long names and notes for the wide desktop: eight by the shared transport
 * there; back, everybody goes by themselves.
 */
export const LONG_TRANSPORT: EventTransport = eventTransportSchema.parse({
  terms: [
    {
      ...EVENT_TRANSPORT.terms[0],
      label: "1. turnus – pokračovací s delším názvem",
      there: {
        date: "2027-07-04",
        own: 2,
        shared: LONG_TRAVELLERS.length,
        unanswered: 1,
        travellers: LONG_TRAVELLERS,
      },
      back: { date: "2027-07-17", own: 10, shared: 0, unanswered: 1, travellers: [] },
    },
    EVENT_TRANSPORT.terms[1],
  ],
})
