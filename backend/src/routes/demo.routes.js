import { Router } from "express";
import { createDemoController } from "../controllers/demo.controller.js";

const router = Router();

// Signed out: makes a throwaway account and signs the visitor in
router.post("/", createDemoController);

export default router;
