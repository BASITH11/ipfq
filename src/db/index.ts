import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "./schema";

declare global {
  // Re-use one connection pool across hot reloads in development.
  var __ipfqPool: mysql.Pool | undefined;
}

const pool =
  globalThis.__ipfqPool ??
  mysql.createPool({ uri: process.env.DATABASE_URL, connectionLimit: 10, charset: "utf8mb4" });
if (process.env.NODE_ENV !== "production") globalThis.__ipfqPool = pool;

export const db = drizzle(pool, { schema, mode: "default" });
export { pool, schema };
