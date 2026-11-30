import type { Meta, StoryObj } from "@storybook/react-vite"
import { http, HttpResponse } from "msw"
import { expect } from "storybook/test"

import { apiUrl, failOn } from "@/screens/msw"
import {
  AT_1024,
  AT_1920,
  fitsTheWindow,
  organizerBackend,
  screenMeta,
  showsHeading,
} from "@/screens/screenMeta"
import { showsText } from "@/screens/steps"

import { eventSummariesSchema } from "@/features/events/api/eventSchemas"
import { EVENT_SUMMARIES } from "@/features/events/fixtures/events"
import { ORGANIZATION } from "@/features/organizations/fixtures/organizations"

const EVENTS = "/organizations/:organizationId/events"
const LONG_EVENT_NAME =
  "Letní tábor Jizerské hory pro mladší i starší oddíly s putováním po hřebenech 2027"

const meta = {
  title: "Screens/Organization/OrganizationEvents",
  ...screenMeta,
  args: { url: `/organizations/${ORGANIZATION.id}` },
  beforeEach: ({ msw }) => {
    msw.use(...organizerBackend())
  },
} satisfies Meta<typeof screenMeta.component>

export default meta

type Story = StoryObj<typeof meta>

/** "Akce a turnusy": the events of one organization (S2-04). */
export const OrganizationEvents: Story = { play: showsHeading("Akce a turnusy") }

/** No event yet: the way to the first one. */
export const NoEvents: Story = {
  beforeEach: ({ msw }) => {
    msw.use(http.get(apiUrl(EVENTS), () => HttpResponse.json([])))
  },
  play: () => showsText("Zatím žádné akce"),
}

/** Another organizer's or a removed organization. */
export const OrganizationUnavailable: Story = {
  args: { url: "/organizations/0190c0de-0000-7000-8000-000000000299" },
  play: () => showsText("Záznam není dostupný"),
}

/** A server failure reads the same as an unavailable organization (as the app renders it). */
export const LoadFailed: Story = {
  beforeEach: ({ msw }) => {
    msw.use(...failOn("get", EVENTS))
  },
  play: () => showsText("Záznam není dostupný"),
}

/**
 * A long event name wraps instead of being cut and a long description is cut to one
 * line, so neither widens the table, on a wide desktop (S5-T07).
 */
export const LongEventNameAt1920: Story = {
  globals: AT_1920,
  beforeEach: ({ msw }) => {
    msw.use(
      http.get(apiUrl(EVENTS), () =>
        HttpResponse.json(
          eventSummariesSchema.parse([
            {
              ...EVENT_SUMMARIES[0],
              name: LONG_EVENT_NAME,
              description:
                "Dva týdny v chatkách nad Bedřichovem: každý den výprava po hřebenech, večer táborák a hry. ".repeat(
                  4,
                ),
            },
            ...EVENT_SUMMARIES.slice(1),
          ]),
        ),
      ),
    )
  },
  play: async ({ canvas }) => {
    await showsHeading("Akce a turnusy")({ canvas })
    const link = canvas.getByRole("link", { name: LONG_EVENT_NAME })
    await expect(link.scrollWidth).toBeLessThanOrEqual(link.clientWidth)
    const box = canvas.getByRole("table").parentElement!
    await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth)
    await fitsTheWindow()
  },
}

/** The same at 1024 px in the dark theme. */
export const LongEventNameAt1024Dark: Story = {
  ...LongEventNameAt1920,
  globals: { ...AT_1024, theme: "dark" },
}
