import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationEditDialog } from "./LocationEditDialog";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ order: async () => ({ data: [], error: null }) }) }) },
}));

const legacy = "https://live.staticflickr.com/65535/55360973454_2c00a8cf1b_h.jpg";
const markdown = `[![Grote Markt](${legacy})](https://flic.kr/p/2sm4sEj "Grote Markt")`;
afterEach(cleanup);

const openEditor = () => {
  const onSave = vi.fn().mockResolvedValue(undefined);
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <LocationEditDialog location={{ id: "location-id", name: "Grote Markt", latitude: 51, longitude: 4, image_path: legacy, status: "approved" } as any}
        isOpen onSave={onSave} onClose={onClose} />
    </QueryClientProvider>
  );
  return { onSave, onClose };
};

describe("Flickr Markdown editor", () => {
  it("previews and saves linked Markdown without writing to the live database", async () => {
    const { onSave } = openEditor();
    fireEvent.change(screen.getByLabelText("Flickr Markdown"), { target: { value: markdown } });
    expect(screen.getByRole("img", { name: "Preview" })).toHaveAttribute("src", legacy);
    fireEvent.click(screen.getByRole("button", { name: /^Opslaan$/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith("location-id", expect.objectContaining({ image_path: markdown })));
  });

  it("rejects invalid changed input with a Dutch message and does not save", () => {
    const { onSave } = openEditor();
    fireEvent.change(screen.getByLabelText("Flickr Markdown"), { target: { value: "broken photo" } });
    fireEvent.click(screen.getByRole("button", { name: /^Opslaan$/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Plak geldige Flickr Markdown");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("allows unchanged legacy photos when saving unrelated edits", async () => {
    const { onSave } = openEditor();
    fireEvent.click(screen.getByRole("button", { name: /^Opslaan$/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith("location-id", expect.objectContaining({ image_path: legacy })));
  });

  it("shows failed-image feedback and resets it for a new preview source", () => {
    openEditor();
    fireEvent.error(screen.getByRole("img", { name: "Preview" }));
    expect(screen.getByRole("status")).toHaveTextContent("Foto niet beschikbaar");
    fireEvent.change(screen.getByLabelText("Flickr Markdown"), { target: { value: markdown.replace("_h.jpg", "_b.jpg") } });
    expect(screen.getByRole("img", { name: "Preview" })).toHaveAttribute("src", legacy.replace("_h.jpg", "_b.jpg"));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});