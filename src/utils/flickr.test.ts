import { describe, expect, it } from "vitest";
import { isValidFlickrPhotoUpdate, parseFlickrEmbed } from "./flickr";

const image = "https://live.staticflickr.com/65535/55360973454_2c00a8cf1b_h.jpg";
const link = "https://flic.kr/p/2sm4sEj";
const markdown = `[![Grote Liefde voor de Grote Markt](${image})](${link} "Grote Liefde voor de Grote Markt")[Grote Liefde voor de Grote Markt](${link}) by [Stijn Swinnen](https://www.flickr.com/photos/anendel/), on Flickr`;

describe("Flickr location photos", () => {
  it("extracts the actual Grote Markt Markdown without treating attribution as a URL", () => {
    expect(parseFlickrEmbed(markdown)).toEqual({ imgSrc: image, linkHref: link, alt: "Grote Liefde voor de Grote Markt" });
  });
  it("accepts linked images without titles and with optional image titles", () => {
    expect(parseFlickrEmbed(`[![Markt](${image})](${link})`)?.linkHref).toBe(link);
    expect(parseFlickrEmbed(`[![Markt](${image} "Foto")](${link} 'Markt')`)?.imgSrc).toBe(image);
  });
  it("preserves legacy HTML and its Flickr backlink without executing scripts", () => {
    const html = `<a data-flickr-embed="true" href="https://www.flickr.com/photos/anendel/55360973454/"><img src="${image}" alt="Markt" /></a><script>alert('ignored')</script>`;
    expect(parseFlickrEmbed(html)).toEqual({ imgSrc: image, linkHref: "https://www.flickr.com/photos/anendel/55360973454/", alt: "Markt" });
  });
  it("preserves direct image URLs", () => {
    expect(parseFlickrEmbed(image)).toEqual({ imgSrc: image, linkHref: null, alt: null });
  });
  it("returns no photo for empty or malformed content", () => {
    for (const value of [null, undefined, "", "  ", "[![broken]", "not a URL", `<a href="${link}">no image</a>`]) {
      expect(parseFlickrEmbed(value)).toBeNull();
    }
  });
  it("rejects unsafe image protocols and non-Flickr backlinks", () => {
    for (const value of ["javascript:alert(1)", `[![x](http://example.com/x.jpg)](${link})`, `[![x](${image})](https://flickr.com.evil.test/photo)`, `<a href="javascript:alert(1)"><img src="${image}"></a>`, `[![x](${image})](https://example.com/photo)`]) {
      expect(parseFlickrEmbed(value)).toBeNull();
    }
  });
  it("requires valid linked Markdown for changed nonempty entries", () => {
    expect(isValidFlickrPhotoUpdate(markdown, image)).toBe(true);
    expect(isValidFlickrPhotoUpdate("", image)).toBe(true);
    expect(isValidFlickrPhotoUpdate(image, image)).toBe(true);
    expect(isValidFlickrPhotoUpdate(image, null)).toBe(false);
    expect(isValidFlickrPhotoUpdate("broken", image)).toBe(false);
    expect(isValidFlickrPhotoUpdate(`[![x](${image})](https://example.com/photo)`, image)).toBe(false);
  });
});