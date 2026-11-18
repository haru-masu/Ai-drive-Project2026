import { Router } from "express";
import { askAi, listAiHistory } from "./aiController";

const aiRouter = Router();

aiRouter.get("/history", listAiHistory);
aiRouter.post("/ask", askAi);

export default aiRouter;
