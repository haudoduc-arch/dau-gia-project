/** Nhận diện DB trên máy hoặc service db cố định của bộ Docker local; không mở cờ cho host bất kỳ. */
export function isLocalSeedTarget(environment = process.env) {
  if (!environment.DATABASE_URL) return false;
  const url = new URL(environment.DATABASE_URL);
  if (["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname)) return true;
  return (
    environment.LOCAL_DOCKER_SETUP === "true" &&
    environment.RENDER !== "true" &&
    url.hostname === "db" &&
    ["postgresql:", "postgres:"].includes(url.protocol) &&
    url.username === "auction" &&
    url.pathname === "/auction" &&
    (!url.port || url.port === "5432")
  );
}

/** Chỉ cho phép seed DB local hoặc DB demo Render được bật rõ ràng trong cấu hình. */
export function assertSeedTarget(environment = process.env) {
  if (!environment.DATABASE_URL) throw new Error("Cần cấu hình DATABASE_URL trước khi seed.");
  const local = isLocalSeedTarget(environment);
  const renderDemo = environment.RENDER === "true" && environment.ALLOW_REMOTE_DEMO_SEED === "true";
  if (!local && !renderDemo)
    throw new Error("Seed DB online chỉ được phép trên Render khi ALLOW_REMOTE_DEMO_SEED=true.");
}
