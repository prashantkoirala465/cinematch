import { redirect } from "next/navigation";

import { PeopleDeck } from "@/components/people/people-deck";
import type { Person, PersonMatch } from "@/features/people/types";
import { apiFetch, getAuthenticatedUser, getMyProfile } from "@/lib/api/server";

export default async function HomePage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/")}`);
  }

  const profile = await getMyProfile();
  if (!profile) {
    redirect(`/login?next=${encodeURIComponent("/")}`);
  }
  if (!profile.onboardingCompleted) {
    redirect("/onboarding");
  }

  const [peopleResponse, matchesResponse] = await Promise.all([
    apiFetch("/people"),
    apiFetch("/matches"),
  ]);

  if (peopleResponse.status === 403) {
    redirect("/onboarding");
  }
  if (!peopleResponse.ok) {
    throw new Error("Could not load people. The matching API may be unavailable.");
  }

  const peoplePayload = (await peopleResponse.json().catch(() => ({}))) as {
    people?: Person[];
  };
  const matchesPayload = matchesResponse.ok
    ? ((await matchesResponse.json().catch(() => ({}))) as { matches?: PersonMatch[] })
    : {};

  return (
    <PeopleDeck
      people={peoplePayload.people ?? []}
      profile={profile}
      recentMatches={matchesPayload.matches ?? []}
    />
  );
}
