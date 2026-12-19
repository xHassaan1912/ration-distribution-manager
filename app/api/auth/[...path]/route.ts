import { NextResponse } from "next/server";
import { getNeonAuth, isNeonAuthConfigured } from "../../../_server/auth";

type RouteCtx = { params: Promise<{ path: string[] }> };

function unconfiguredResponse() {
  return NextResponse.json(
    {
      error:
        "Neon Auth is not configured. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (32+ chars) in .env.local.",
    },
    { status: 503 }
  );
}

export async function GET(request: Request, ctx: RouteCtx) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getNeonAuth().handler().GET(request, ctx);
}

export async function POST(request: Request, ctx: RouteCtx) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getNeonAuth().handler().POST(request, ctx);
}

export async function PUT(request: Request, ctx: RouteCtx) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getNeonAuth().handler().PUT(request, ctx);
}

export async function PATCH(request: Request, ctx: RouteCtx) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getNeonAuth().handler().PATCH(request, ctx);
}

export async function DELETE(request: Request, ctx: RouteCtx) {
  if (!isNeonAuthConfigured()) return unconfiguredResponse();
  return getNeonAuth().handler().DELETE(request, ctx);
}
