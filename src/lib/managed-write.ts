import "server-only";
import { authorizeApi } from "./admin-auth";
import { logActivity } from "./staff";

// All setup mutations require manager access and a same-origin request.
// Record successful changes without storing form contents or query parameters.
export function managedWrite<T extends unknown[]>(
  handler: (request: Request, ...args: T) => Promise<Response>,
) {
  return async (request: Request, ...args: T) => {
    const actor = await authorizeApi(request, "manage");
    if (actor instanceof Response) return actor;
    const response = await handler(request, ...args);
    if (response.ok) {
      const path = new URL(request.url).pathname;
      const resource = path
        .split("/")
        .slice(2)
        .filter(Boolean)
        .map((s) => (/^\d+$/.test(s) ? "#" + s : s.replaceAll("-", " ")))
        .join(" ");
      const action =
        request.method === "DELETE" ? "Removed" : request.method === "POST" ? "Saved" : "Updated";
      await logActivity(
        actor,
        path.includes("homepage") ? "Website" : "Tours",
        action + " " + resource.slice(0, 150),
      );
    }
    return response;
  };
}
