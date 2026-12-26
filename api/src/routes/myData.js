// Gives a person their own data back through a private link. Read only.
// The link's code comes in a header, so it never lands in an address or a log.
//
//   GET /v1/my-data                      → their homes, like GET /v1/homes
//   GET /v1/my-data/:id/photos/:photo
//   GET /v1/my-data/:id/papers/:paper/:part
import { Router } from "express";
import { HttpError } from "../lib/http.js";
import * as links from "../models/dataLinks.js";
import { sendLandlordPhoto } from "./approvals.js";
import { everything, sendPaperPart, sendPhoto } from "./homes.js";

export const myDataRouter = Router();

myDataRouter.use(async (req, res, next) => {
  const token = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization || "")?.[1];
  const id = token && (await links.ownerOf(token));
  if (!id) throw new HttpError(404, "link_over", "This link has expired or was replaced by a newer one.");
  req.user = { id };
  res.set("Cache-Control", "no-store");
  next();
});

myDataRouter.get("/", async (req, res) => res.json({ homes: await everything(req.user.id) }));
myDataRouter.get("/:id/photos/:photo", sendPhoto);
myDataRouter.get("/:id/approvals/:approval/photos/:photo", sendLandlordPhoto);
myDataRouter.get("/:id/papers/:paper/:part", sendPaperPart);
