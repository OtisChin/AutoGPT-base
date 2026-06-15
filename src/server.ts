import express, { ErrorRequestHandler } from "express";
import cors from "cors";
import { ZodError } from "zod";
import { adminRouter } from "./admin.js";
import { config } from "./config.js";
import { router } from "./routes.js";
import { UpstreamError } from "./upstream.js";

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.frontendOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "2mb" }));
app.use(adminRouter);
app.use(router);

const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  void next;
  if (error instanceof ZodError) {
    response.status(400).json({
      code: "BAD_REQUEST",
      message: "请求参数不正确",
      issues: error.issues,
    });
    return;
  }

  if (error instanceof UpstreamError) {
    response.status(error.status && error.status >= 400 ? error.status : 502).json({
      code: "UPSTREAM_ERROR",
      message: error.message,
    });
    return;
  }

  response.status(500).json({
    code: "INTERNAL_ERROR",
    message: error instanceof Error ? error.message : "服务器错误",
  });
};

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`AutoGPT REDEEM backend listening on http://localhost:${config.port}`);
});
