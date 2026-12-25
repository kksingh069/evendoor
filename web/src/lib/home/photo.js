// Turns a camera picture or a file into a photo we can keep.
// Drawing it again also drops hidden details such as the GPS place.
const LONG_SIDE = 1600;

export async function fingerprint(blob) {
  const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// How bright the picture is, 0 to 255. Measured on a tiny copy.
function brightness(canvas) {
  const small = document.createElement("canvas");
  small.width = small.height = 24;
  const ctx = small.getContext("2d");
  ctx.drawImage(canvas, 0, 0, 24, 24);
  const { data } = ctx.getImageData(0, 0, 24, 24);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
  return sum / (data.length / 4);
}

export async function makePhoto(source, width, height, from) {
  const scale = Math.min(1, LONG_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  const dark = brightness(canvas) < 38;
  let blob;
  // Stay well under the 1.5 MB the server accepts, even for a very busy picture.
  for (const quality of [0.82, 0.68, 0.5]) {
    blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (blob && blob.size < 1_200_000) break;
  }
  const photo = { id: crypto.randomUUID(), blob, width: canvas.width, height: canvas.height, source: from, taken: new Date().toISOString(), sha: await fingerprint(blob), dark };
  canvas.width = canvas.height = 0;
  return photo;
}

export async function photoFromFile(file) {
  let picture;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new Error(`“${file.name}” can't be opened here. Please choose a JPG or PNG photo.`);
  }
  const photo = await makePhoto(picture, picture.width, picture.height, "gallery");
  picture.close();
  return photo;
}
