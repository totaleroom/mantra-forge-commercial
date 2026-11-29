import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient({
  // The base URL of your auth backend. Defaults to relative path in unified server layouts.
  baseURL: typeof window !== "undefined" 
    ? window.location.origin 
    : (process.env.BETTER_AUTH_URL || ""),
});

// Helper hooks or wrapper handlers can be exported below to streamline login / signup workflows.
export const signIn = async (email, password) => {
  return await authClient.signIn.email({
    email,
    password,
    callbackURL: "/dashboard"
  });
};

export const signUp = async (name, email, password) => {
  return await authClient.signUp.email({
    email,
    password,
    name,
    callbackURL: "/dashboard"
  });
};

export const signOut = async () => {
  return await authClient.signOut({
    callbackURL: "/login"
  });
};
