import { getPublishedEvent, listCatalog, readCatalogQuery } from "../../services/catalog.js";

// EVENTS: the public catalog of published events.
export const listEventsController = async (req, res) => {
  const options = readCatalogQuery(req.query);
  return res.status(200).json(await listCatalog(options));
};

// EVENT DETAILS: one published event by code. Drafts and unknown codes are 404.
export const getEventController = async (req, res) => {
  return res.status(200).json(await getPublishedEvent(req.params.code));
};
