import express from "express";
import type { NextFunction, Request, Response } from "express";
import { config } from "./config.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "./error_types.js";

const app = express();
const PORT = 8080;

type APIConfig = {
  fileserverHits: number;
};

function middlewareLogging(req: Request, res: Response, next: NextFunction) {
  res.on("finish", () => {
    if (res.statusCode != 200) {
      console.log(
        `[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`,
      );
    }
  });
  next();
}

function middlewareMetricsInc(req: Request, res: Response, next: NextFunction) {
  config.fileserverHits++;
  next();
}

function handlerReadiness(req: Request, res: Response) {
  res.set({
    "Content-Type": "text/plain; charset=utf-8",
  });
  res.status(200).send("OK");
}

function handlerGetMetrics(req: Request, res: Response) {
  res.set({
    "Content-Type": "text/html; charset=utf-8",
  });
  res.status(200).send(`<html>
    <body>
      <h1>Welcome, Chirpy Admin</h1>
      <p>Chirpy has been visited ${config.fileserverHits} times!</p>
    </body>
  </html>`);
}

function handlerResetMetrics(req: Request, res: Response) {
  config.fileserverHits = 0;
  res.set({
    "Content-Type": "text/plain; charset=utf-8",
  });
  res.status(200).send("OK");
}

function handlerValidateChirp(req: Request, res: Response) {
  if (!req.body) {
    throw new BadRequestError("Something went wrong");
  } else if (req.body.body.length > 140) {
    throw new BadRequestError("Chirp is too long. Max length is 140");
  } else {
    const cleanedBody = req.body.body.replace(
      /kerfuffle|sharbert|fornax/gi,
      "****",
    );
    const resBody = {
      cleanedBody,
    };
    const body = JSON.stringify(resBody);
    res.status(200).send(body);
  }
}

function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  console.error(err);
  let status = 500;
  if (err instanceof BadRequestError) {
    status = 400;
  } else if (err instanceof NotFoundError) {
    status = 404;
  } else if (err instanceof UnauthorizedError) {
    status = 401;
  } else if (err instanceof ForbiddenError) {
    status = 403;
  }
  const message =
    err instanceof Error && err.message ? err.message : "Internal Server Error";

  const resBody = {
    error: message,
  };
  const body = JSON.stringify(resBody);
  res.status(status).send(body);
}

app.use(middlewareLogging);
app.use("/app", middlewareMetricsInc, express.static("public"));
app.use(express.json());

app.get("/api/healthz", (req, res) => handlerReadiness(req, res));
app.get("/admin/metrics", (req, res) => handlerGetMetrics(req, res));
app.post("/admin/reset", (req, res) => handlerResetMetrics(req, res));
app.post("/api/validate_chirp", (req, res) => handlerValidateChirp(req, res));

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
