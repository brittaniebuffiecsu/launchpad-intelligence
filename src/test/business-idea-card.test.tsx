import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import BusinessIdeaCard from "@/components/BusinessIdeaCard";

it("allows keyboard selection of a business idea", () => {
  const select = vi.fn();
  const idea = { id:"1", name:"Test idea", description:"Description", problem:"Problem", viabilityScore:60, profitPotential:"Unknown", timeToLaunch:"Unknown", startupCost:"Unknown", experienceNeeded:"Beginner", urgencyLevel:"medium" as const, tags:[] };
  render(<BusinessIdeaCard idea={idea} index={0} onSelect={select} />);
  const card = screen.getByRole("button", { name:"Build Test idea" });
  card.focus();
  expect(card).toHaveFocus();
  expect(screen.queryByText(/% viable/i)).not.toBeInTheDocument();
  expect(screen.getByText("Profit estimate:")).toBeInTheDocument();
  fireEvent.keyDown(card, { key:"Enter" });
  fireEvent.keyDown(card, { key:" " });
  expect(select).toHaveBeenCalledTimes(2);
  expect(select).toHaveBeenCalledWith(idea);
});
