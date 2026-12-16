import { Router } from "express";
import { showChat } from "./chatController";

const chatRouter = Router();
chatRouter.get("/", showChat);
export default chatRouter;
