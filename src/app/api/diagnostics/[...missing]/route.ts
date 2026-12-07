/** Missing diagnostics never reveal whether a switched-off or denied probe exists.
 * Deliberately no identity, database, timing collector or request inspection. */
export function GET() {
  return new Response(null, { status: 404 });
}
export { GET as HEAD, GET as OPTIONS, GET as POST, GET as PUT, GET as PATCH, GET as DELETE };
