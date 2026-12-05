// Illustrations of the public pages (S5-T03). They carry the akc.io identity and fit every kind of
// event (a camp, a training weekend, a workshop, a course), so they show what every event has: its
// things (a calendar, a name badge, a ticket, a place), its people, its rooms, a phone with the
// registration, and a board the organizer's photos are pinned to. Colours come from the theme
// tokens plus the `illustration-*` tokens, which exist only for illustrations and are dimmed in
// dark mode. All of them are decorative (DESIGN.md, Illustrations).
import { useState } from "react"

import { Monogram } from "@/components/BrandMark"
import { cn } from "@/lib/utils"

/** C2 „Věci akce“: a calendar with the day picked, a name badge on a lanyard, a ticket, a pin. */
export function EventThingsIllustration() {
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      className="block size-full"
    >
      <rect
        width="400"
        height="300"
        className="fill-secondary"
      />
      <circle
        cx="352"
        cy="250"
        r="64"
        className="fill-accent"
      />
      <circle
        cx="46"
        cy="58"
        r="9"
        className="fill-card"
      />
      <circle
        cx="214"
        cy="40"
        r="6"
        className="fill-illustration-ochre"
      />

      {/* Calendar */}
      <g transform="rotate(-6 155 160)">
        <rect
          x="70"
          y="80"
          width="170"
          height="150"
          rx="20"
          className="fill-card"
        />
        <path
          d="M90 80h130a20 20 0 0 1 20 20v22H70v-22a20 20 0 0 1 20-20z"
          className="fill-primary"
        />
        <rect
          x="104"
          y="64"
          width="11"
          height="32"
          rx="5.5"
          className="fill-sidebar"
        />
        <rect
          x="195"
          y="64"
          width="11"
          height="32"
          rx="5.5"
          className="fill-sidebar"
        />
        {[136, 166, 196].map((y) =>
          [88, 124, 160, 196].map((x) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="26"
              height="20"
              rx="6"
              className={x === 124 && y === 166 ? "fill-primary" : "fill-secondary"}
            />
          )),
        )}
        <circle
          cx="137"
          cy="176"
          r="21"
          strokeWidth="5"
          className="fill-none stroke-illustration-ochre"
        />
      </g>

      {/* Name badge on a lanyard, with the monogram */}
      <path
        d="M296 0l-10 150M338 0l-14 150"
        strokeWidth="6"
        strokeLinecap="round"
        className="fill-none stroke-primary"
      />
      <g transform="rotate(6 306 200)">
        <rect
          x="262"
          y="144"
          width="90"
          height="112"
          rx="16"
          className="fill-card"
        />
        <rect
          x="284"
          y="162"
          width="44"
          height="44"
          rx="13"
          className="fill-primary"
        />
        <g
          fill="none"
          strokeWidth="4.5"
          strokeLinecap="round"
          className="stroke-primary-foreground"
        >
          <circle
            cx="302"
            cy="186"
            r="7.5"
          />
          <path d="M309.5 177v17" />
        </g>
        <circle
          cx="317"
          cy="192"
          r="3.2"
          className="fill-primary-foreground"
        />
        <rect
          x="280"
          y="218"
          width="54"
          height="8"
          rx="4"
          className="fill-secondary"
        />
        <rect
          x="289"
          y="233"
          width="36"
          height="8"
          rx="4"
          className="fill-muted"
        />
      </g>

      {/* Ticket */}
      <g transform="rotate(9 205 262)">
        <path
          d="M140 240h130a10 10 0 0 0 0 20a10 10 0 0 0 0 20H140a10 10 0 0 0 0-20a10 10 0 0 0 0-20z"
          className="fill-illustration-ochre"
        />
        <path
          d="M232 244v32"
          strokeWidth="3"
          strokeDasharray="4 5"
          className="stroke-card"
        />
      </g>

      {/* Place */}
      <path
        d="M36 236c0-28 44-28 44 0c0 20-22 36-22 36s-22-16-22-36z"
        className="fill-primary"
      />
      <circle
        cx="58"
        cy="236"
        r="8"
        className="fill-card"
      />
    </svg>
  )
}

/** C1 „Lidé“: an organizer with a clipboard, a waving child, a teenager with a name badge and an
 *  adult with a mug, so no one kind of event or age is implied. */
export function PeopleIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 220"
      aria-hidden
      className={cn("block h-auto w-full", className)}
    >
      <ellipse
        cx="200"
        cy="214"
        rx="200"
        ry="18"
        className="fill-accent"
      />
      <circle
        cx="372"
        cy="34"
        r="12"
        className="fill-card"
      />
      <circle
        cx="390"
        cy="16"
        r="6"
        className="fill-card"
      />

      {/* Organizer with a clipboard */}
      <rect
        x="40"
        y="90"
        width="66"
        height="124"
        rx="33"
        className="fill-primary"
      />
      <circle
        cx="73"
        cy="64"
        r="25"
        className="fill-illustration-skin-mid"
      />
      <path
        d="M48 62a25 25 0 0 1 50 0c-6-12-16-15-25-9c-8-6-19-3-25 9z"
        className="fill-illustration-hair"
      />
      <g transform="rotate(8 100 132)">
        <rect
          x="84"
          y="110"
          width="34"
          height="44"
          rx="5"
          className="fill-card"
        />
        <rect
          x="91"
          y="121"
          width="20"
          height="4"
          rx="2"
          className="fill-secondary"
        />
        <rect
          x="91"
          y="131"
          width="14"
          height="4"
          rx="2"
          className="fill-secondary"
        />
        <rect
          x="94"
          y="105"
          width="14"
          height="8"
          rx="3"
          className="fill-sidebar"
        />
      </g>

      {/* Child waving */}
      <rect
        x="140"
        y="132"
        width="52"
        height="82"
        rx="26"
        className="fill-illustration-ochre"
      />
      <rect
        x="182"
        y="96"
        width="15"
        height="50"
        rx="7.5"
        transform="rotate(28 190 140)"
        className="fill-illustration-ochre"
      />
      <circle
        cx="205"
        cy="96"
        r="9"
        className="fill-illustration-skin-light"
      />
      <circle
        cx="166"
        cy="110"
        r="20"
        className="fill-illustration-skin-light"
      />
      <path
        d="M146 108a20 20 0 0 1 40 0c-6-8-12-4-20-9c-6 6-14 3-20 9z"
        className="fill-illustration-hair"
      />

      {/* Teenager with a name badge */}
      <rect
        x="222"
        y="104"
        width="58"
        height="110"
        rx="29"
        className="fill-card"
      />
      <path
        d="M238 108l13 34l13-34"
        strokeWidth="3"
        className="fill-none stroke-primary"
      />
      <rect
        x="241"
        y="140"
        width="20"
        height="24"
        rx="5"
        className="fill-primary"
      />
      <circle
        cx="251"
        cy="152"
        r="4"
        className="fill-illustration-ochre"
      />
      <circle
        cx="251"
        cy="80"
        r="23"
        className="fill-illustration-skin-deep"
      />
      <path
        d="M228 82a23 23 0 0 1 46 0v10c-4-16-10-19-23-19s-19 3-23 19z"
        className="fill-sidebar"
      />

      {/* Adult with a mug */}
      <rect
        x="306"
        y="96"
        width="62"
        height="118"
        rx="31"
        className="fill-sidebar"
      />
      <circle
        cx="337"
        cy="70"
        r="24"
        className="fill-illustration-skin-light"
      />
      <path
        d="M313 66a24 24 0 0 1 48 0c-10-4-22-14-30-4c-6-2-12 0-18 4z"
        className="fill-illustration-ochre"
      />
      <rect
        x="292"
        y="136"
        width="22"
        height="26"
        rx="5"
        className="fill-card"
      />
      <path
        d="M292 144h-4a6 6 0 0 0 0 12h4"
        strokeWidth="3"
        className="fill-none stroke-card"
      />
    </svg>
  )
}

/** C1 in small: the organizer with a clipboard, next to the contact. */
export function OrganizerIllustration() {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden
      className="block size-14 shrink-0"
    >
      <circle
        cx="32"
        cy="32"
        r="32"
        className="fill-secondary"
      />
      <rect
        x="16"
        y="36"
        width="26"
        height="34"
        rx="13"
        className="fill-primary"
      />
      <circle
        cx="29"
        cy="25"
        r="10"
        className="fill-illustration-skin-mid"
      />
      <path
        d="M19 24a10 10 0 0 1 20 0c-3-5-7-6-10-4c-3-2-7-1-10 4z"
        className="fill-illustration-hair"
      />
      <rect
        x="36"
        y="34"
        width="14"
        height="18"
        rx="3"
        transform="rotate(8 43 43)"
        className="fill-card"
      />
    </svg>
  )
}

/** A phone with a confirmed registration: the participant's side, any kind of event. */
export function ParticipantPhoneIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 200"
      aria-hidden
      className={cn("block w-full", className)}
    >
      <circle
        cx="168"
        cy="104"
        r="76"
        className="fill-accent"
      />
      <circle
        cx="46"
        cy="44"
        r="8"
        className="fill-illustration-ochre"
      />
      {/* The phone. */}
      <rect
        x="72"
        y="18"
        width="96"
        height="170"
        rx="18"
        className="fill-sidebar"
      />
      <rect
        x="80"
        y="30"
        width="80"
        height="146"
        rx="11"
        className="fill-card"
      />
      {/* The event on the screen: a header band, two lines, a confirmed term. */}
      <rect
        x="88"
        y="40"
        width="64"
        height="30"
        rx="7"
        className="fill-secondary"
      />
      <rect
        x="95"
        y="49"
        width="36"
        height="5"
        rx="2.5"
        className="fill-primary"
      />
      <rect
        x="95"
        y="58"
        width="24"
        height="4"
        rx="2"
        className="fill-muted-foreground"
      />
      <rect
        x="88"
        y="80"
        width="64"
        height="22"
        rx="7"
        className="fill-muted"
      />
      <circle
        cx="99"
        cy="91"
        r="5"
        className="fill-primary"
      />
      <rect
        x="109"
        y="88"
        width="34"
        height="5"
        rx="2.5"
        className="fill-muted-foreground"
      />
      <rect
        x="88"
        y="108"
        width="64"
        height="22"
        rx="7"
        className="fill-muted"
      />
      <rect
        x="95"
        y="116"
        width="44"
        height="5"
        rx="2.5"
        className="fill-muted-foreground"
      />
      <rect
        x="96"
        y="148"
        width="48"
        height="14"
        rx="7"
        className="fill-primary"
      />
      {/* The check of a confirmed registration, popping out of the screen. */}
      <circle
        cx="166"
        cy="54"
        r="22"
        className="fill-primary"
      />
      <path
        d="M156 54l7 7l13-14"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
      {/* The hand holding it. */}
      <path
        d="M58 200v-36c0-10 8-16 16-12l10 6v42z"
        className="fill-illustration-skin-mid"
      />
      <rect
        x="62"
        y="150"
        width="22"
        height="12"
        rx="6"
        className="fill-illustration-skin-mid"
      />
    </svg>
  )
}

/** Rooms with beds and name tags: the organizer's side, filling the beds of an event. */
export function RoomsIllustration({ className }: { className?: string }) {
  const beds = [
    { x: 30, y: 58, isTaken: true },
    { x: 92, y: 58, isTaken: true },
    { x: 30, y: 128, isTaken: true },
    { x: 92, y: 128, isTaken: false },
  ]
  return (
    <svg
      viewBox="0 0 240 200"
      aria-hidden
      className={cn("block w-full", className)}
    >
      <circle
        cx="200"
        cy="40"
        r="26"
        className="fill-sidebar-accent"
      />
      {/* The plan of a room. */}
      <rect
        x="16"
        y="30"
        width="150"
        height="160"
        rx="16"
        className="fill-card"
      />
      <rect
        x="16"
        y="30"
        width="150"
        height="16"
        rx="8"
        className="fill-secondary"
      />
      {beds.map(({ x, y, isTaken }) => (
        <g key={`${x}-${y}`}>
          <rect
            x={x}
            y={y}
            width="52"
            height="58"
            rx="9"
            className={isTaken ? "fill-accent" : "fill-muted"}
          />
          <rect
            x={x + 8}
            y={y + 6}
            width="36"
            height="12"
            rx="6"
            className="fill-card"
          />
          {isTaken ? (
            <rect
              x={x + 6}
              y={y + 26}
              width="40"
              height="24"
              rx="6"
              className="fill-primary"
            />
          ) : (
            <rect
              x={x + 14}
              y={y + 34}
              width="24"
              height="6"
              rx="3"
              className="fill-muted-foreground"
            />
          )}
        </g>
      ))}
      {/* A name tag on its way to the free bed, the monogram on it. */}
      <g transform="rotate(-8 196 132)">
        <rect
          x="168"
          y="104"
          width="58"
          height="56"
          rx="10"
          className="fill-illustration-ochre"
        />
        <rect
          x="178"
          y="114"
          width="20"
          height="20"
          rx="6"
          className="fill-primary"
        />
        <rect
          x="178"
          y="142"
          width="38"
          height="6"
          rx="3"
          className="fill-card"
        />
      </g>
    </svg>
  )
}

/** The organizer's toolkit: a list of registrations being accepted, a room plan filling up, a
 *  ticket, a payment card and a coin, so the whole event is in one place. */
export function OrganizerToolkitIllustration({ className }: { className?: string }) {
  const registrations = [
    { y: 92, skin: "fill-illustration-skin-light", isAccepted: true },
    { y: 140, skin: "fill-illustration-skin-deep", isAccepted: true },
    { y: 188, skin: "fill-illustration-skin-mid", isAccepted: false },
  ]
  const beds = [
    { x: 36, y: 182, isTaken: true },
    { x: 80, y: 182, isTaken: true },
    { x: 36, y: 222, isTaken: true },
    { x: 80, y: 222, isTaken: false },
  ]
  return (
    <svg
      viewBox="0 0 400 300"
      aria-hidden
      className={cn("block h-auto w-full", className)}
    >
      <circle
        cx="214"
        cy="150"
        r="128"
        className="fill-accent"
      />
      <circle
        cx="56"
        cy="64"
        r="9"
        className="fill-illustration-ochre"
      />
      <circle
        cx="370"
        cy="150"
        r="7"
        className="fill-secondary"
      />

      {/* The list of registrations: two accepted, one waiting. */}
      <rect
        x="130"
        y="40"
        width="170"
        height="200"
        rx="20"
        className="fill-card"
      />
      <path
        d="M150 40h130a20 20 0 0 1 20 20v14H130V60a20 20 0 0 1 20-20z"
        className="fill-primary"
      />
      {[150, 162, 174].map((cx) => (
        <circle
          key={cx}
          cx={cx}
          cy="57"
          r="3.5"
          className="fill-primary-foreground"
        />
      ))}
      {registrations.map(({ y, skin, isAccepted }) => (
        <g key={y}>
          <rect
            x="144"
            y={y}
            width="142"
            height="36"
            rx="10"
            className="fill-secondary"
          />
          <circle
            cx="162"
            cy={y + 18}
            r="10"
            className={skin}
          />
          <rect
            x="180"
            y={y + 10}
            width="58"
            height="6"
            rx="3"
            className="fill-muted-foreground"
          />
          <rect
            x="180"
            y={y + 21}
            width="38"
            height="5"
            rx="2.5"
            className="fill-card"
          />
          <rect
            x="256"
            y={y + 8}
            width="20"
            height="20"
            rx="6"
            className={isAccepted ? "fill-primary" : "fill-card"}
          />
          {isAccepted ? (
            <path
              d={`M261 ${y + 18}l4 4l7-8`}
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-primary-foreground"
            />
          ) : null}
        </g>
      ))}

      {/* A ticket pinned to the corner of the list. */}
      <g transform="rotate(12 330 70)">
        <path
          d="M290 54h80a8 8 0 0 0 0 16a8 8 0 0 0 0 16h-80a8 8 0 0 0 0-16a8 8 0 0 0 0-16z"
          className="fill-illustration-ochre"
        />
        <path
          d="M346 58v24"
          strokeWidth="3"
          strokeDasharray="4 4"
          className="stroke-card"
        />
      </g>

      {/* The plan of a room, three beds taken, one free. */}
      <g transform="rotate(-6 78 211)">
        <rect
          x="26"
          y="158"
          width="104"
          height="106"
          rx="16"
          className="fill-card"
        />
        <rect
          x="26"
          y="158"
          width="104"
          height="14"
          rx="7"
          className="fill-secondary"
        />
        {beds.map(({ x, y, isTaken }) => (
          <g key={`${x}-${y}`}>
            <rect
              x={x}
              y={y}
              width="38"
              height="32"
              rx="8"
              className={isTaken ? "fill-accent" : "fill-muted"}
            />
            <rect
              x={x + 6}
              y={y + 5}
              width="26"
              height="8"
              rx="4"
              className="fill-card"
            />
            {isTaken ? (
              <rect
                x={x + 5}
                y={y + 16}
                width="28"
                height="12"
                rx="5"
                className="fill-primary"
              />
            ) : null}
          </g>
        ))}
      </g>

      {/* Payments: a card and a coin. */}
      <g transform="rotate(8 317 231)">
        <rect
          x="262"
          y="196"
          width="110"
          height="70"
          rx="12"
          className="fill-primary"
        />
        <rect
          x="262"
          y="210"
          width="110"
          height="12"
          className="fill-sidebar"
        />
        <rect
          x="276"
          y="234"
          width="20"
          height="14"
          rx="3"
          className="fill-illustration-ochre"
        />
        <rect
          x="304"
          y="240"
          width="50"
          height="5"
          rx="2.5"
          className="fill-primary-foreground"
        />
      </g>
      <circle
        cx="252"
        cy="268"
        r="18"
        className="fill-illustration-ochre"
      />
      <circle
        cx="252"
        cy="268"
        r="11"
        strokeWidth="3"
        className="fill-none stroke-card"
      />
    </svg>
  )
}

/** Kinds of events around one calendar: a workshop, a sports weekend, a course and a trip. None of
 *  them is a camp scene, so every organizer finds their event in it. */
export function EventKindsIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 300"
      aria-hidden
      className={cn("block h-auto w-full", className)}
    >
      {/* The path that joins the events. */}
      <rect
        x="90"
        y="80"
        width="220"
        height="140"
        rx="44"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray="1 16"
        className="fill-none stroke-primary"
      />
      <circle
        cx="200"
        cy="22"
        r="7"
        className="fill-illustration-ochre"
      />
      <circle
        cx="200"
        cy="280"
        r="9"
        className="fill-accent"
      />

      {/* Workshop: a flip chart with a growing chart. */}
      <circle
        cx="90"
        cy="80"
        r="60"
        className="fill-secondary"
      />
      <path
        d="M78 104l-10 26M102 104l10 26"
        strokeWidth="5"
        strokeLinecap="round"
        className="fill-none stroke-muted-foreground"
      />
      <rect
        x="58"
        y="46"
        width="64"
        height="58"
        rx="8"
        className="fill-card"
      />
      <rect
        x="82"
        y="40"
        width="16"
        height="9"
        rx="4"
        className="fill-sidebar"
      />
      <rect
        x="69"
        y="80"
        width="10"
        height="16"
        rx="3"
        className="fill-primary"
      />
      <rect
        x="85"
        y="70"
        width="10"
        height="26"
        rx="3"
        className="fill-illustration-ochre"
      />
      <rect
        x="101"
        y="60"
        width="10"
        height="36"
        rx="3"
        className="fill-primary"
      />

      {/* Sports weekend: a medal and a cone. */}
      <circle
        cx="310"
        cy="80"
        r="60"
        className="fill-accent"
      />
      <path
        d="M312 44h-14l-12 38h14z"
        className="fill-muted-foreground"
      />
      <path
        d="M276 44h14l12 38h-14z"
        className="fill-primary"
      />
      <circle
        cx="294"
        cy="100"
        r="22"
        className="fill-illustration-ochre"
      />
      <circle
        cx="294"
        cy="100"
        r="14"
        strokeWidth="3"
        className="fill-none stroke-card"
      />
      <path
        d="M344 70l13 42h-26z"
        strokeWidth="4"
        strokeLinejoin="round"
        className="fill-illustration-ochre stroke-illustration-ochre"
      />
      <path
        d="M338.5 90h11l2 6h-15z"
        className="fill-card"
      />
      <rect
        x="326"
        y="110"
        width="36"
        height="7"
        rx="3.5"
        className="fill-illustration-ochre"
      />

      {/* Course: an open book and a pencil. */}
      <circle
        cx="90"
        cy="220"
        r="60"
        className="fill-accent"
      />
      <path
        d="M90 212c-12-8-28-10-42-8v44c14-2 30 0 42 8z"
        className="fill-card"
      />
      <path
        d="M90 212c12-8 28-10 42-8v44c-14-2-30 0-42 8z"
        className="fill-card"
      />
      <path
        d="M90 214v40"
        strokeWidth="3"
        strokeLinecap="round"
        className="fill-none stroke-secondary"
      />
      {[218, 228, 238].map((y) => (
        <g key={y}>
          <rect
            x="56"
            y={y}
            width="26"
            height="4"
            rx="2"
            className="fill-muted-foreground"
          />
          <rect
            x="98"
            y={y}
            width="26"
            height="4"
            rx="2"
            className="fill-secondary"
          />
        </g>
      ))}
      <g transform="rotate(-30 104 184)">
        <rect
          x="76"
          y="179"
          width="6"
          height="10"
          rx="2"
          className="fill-primary"
        />
        <rect
          x="82"
          y="179"
          width="40"
          height="10"
          className="fill-illustration-ochre"
        />
        <path
          d="M122 179l11 5l-11 5z"
          className="fill-illustration-skin-light"
        />
      </g>

      {/* Trip: a suitcase with a key tag. */}
      <circle
        cx="310"
        cy="220"
        r="60"
        className="fill-secondary"
      />
      <path
        d="M292 192v-8a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v8"
        strokeWidth="5"
        className="fill-none stroke-muted-foreground"
      />
      <rect
        x="276"
        y="192"
        width="56"
        height="56"
        rx="10"
        className="fill-primary"
      />
      <rect
        x="288"
        y="192"
        width="6"
        height="56"
        className="fill-sidebar"
      />
      <rect
        x="314"
        y="192"
        width="6"
        height="56"
        className="fill-sidebar"
      />
      {[290, 318].map((cx) => (
        <circle
          key={cx}
          cx={cx}
          cy="252"
          r="4.5"
          className="fill-muted-foreground"
        />
      ))}
      <path
        d="M316 182c12 4 20 14 24 26"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="fill-none stroke-illustration-ochre"
      />
      <g transform="rotate(12 348 226)">
        <rect
          x="334"
          y="206"
          width="28"
          height="38"
          rx="7"
          className="fill-illustration-ochre"
        />
        <circle
          cx="348"
          cy="215"
          r="3.5"
          className="fill-secondary"
        />
        <rect
          x="340"
          y="226"
          width="16"
          height="5"
          rx="2.5"
          className="fill-card"
        />
      </g>

      {/* The calendar in the middle, one day picked. */}
      <g transform="rotate(-4 200 150)">
        <rect
          x="156"
          y="106"
          width="88"
          height="88"
          rx="16"
          className="fill-card"
        />
        <path
          d="M172 106h56a16 16 0 0 1 16 16v8h-88v-8a16 16 0 0 1 16-16z"
          className="fill-primary"
        />
        {[176, 216].map((x) => (
          <rect
            key={x}
            x={x}
            y="96"
            width="8"
            height="20"
            rx="4"
            className="fill-sidebar"
          />
        ))}
        {[142, 166].map((y) =>
          [168, 192, 216].map((x) => (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="18"
              height="16"
              rx="5"
              className={x === 192 && y === 166 ? "fill-primary" : "fill-secondary"}
            />
          )),
        )}
      </g>
    </svg>
  )
}

export type BoardPhoto = { src: string; alt: string }

// Alternating tilts, so a row of photos looks pinned by hand.
const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"]

/** C3 „Nástěnka“: akc.io gives the frame, the organizer the photos. Each photo is a print held by
 *  a strip of tape; the monogram is a sticker on the board. A photo that fails to load is left out;
 *  without photos there is no board. */
export function PhotoBoard({ photos }: { photos: BoardPhoto[] }) {
  const [failed, setFailed] = useState<string[]>([])
  const shown = photos.filter((photo) => !failed.includes(photo.src))
  if (shown.length === 0) return null

  return (
    <div className="relative rounded-3xl bg-secondary px-5 pt-8 pb-6 sm:px-8">
      <span
        aria-hidden
        className="absolute -top-4 right-6 rotate-12 text-3xl"
      >
        <Monogram />
      </span>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((photo, index) => (
          <li
            key={photo.src}
            className={cn("relative bg-card p-2 pb-5 shadow-md", TILTS[index % TILTS.length])}
          >
            <span
              aria-hidden
              className="absolute -top-3 left-1/2 h-6 w-16 -translate-x-1/2 -rotate-3 rounded-sm bg-illustration-ochre/75"
            />
            <img
              src={photo.src}
              alt={photo.alt}
              onError={() => setFailed((list) => [...list, photo.src])}
              className="block aspect-video w-full object-cover"
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
