import { describe, it, expect } from "vitest";
import { AsciiReveal, AsciiSkeleton } from "ascii-reveal";
import {
  StudioAsciiReveal,
  Step1QuestionsAsciiSkeleton,
  Step2GrillAsciiSkeleton,
  Step2PrdAsciiSkeleton,
  Step3SynthesisAsciiSkeleton,
} from "../src/components/studio/ui/StudioAsciiSkeletons.jsx";

describe("ASCII Reveal Studio Skeletons", () => {
  it("exports AsciiReveal and AsciiSkeleton from ascii-reveal", () => {
    expect(AsciiReveal).toBeTruthy();
    expect(["function", "object"]).toContain(typeof AsciiReveal);
    expect(typeof AsciiSkeleton).toBe("function");
  });

  it("exports all Studio V2 ASCII Reveal wrapper and step skeleton components", () => {
    expect(typeof StudioAsciiReveal).toBe("function");
    expect(typeof Step1QuestionsAsciiSkeleton).toBe("function");
    expect(typeof Step2GrillAsciiSkeleton).toBe("function");
    expect(typeof Step2PrdAsciiSkeleton).toBe("function");
    expect(typeof Step3SynthesisAsciiSkeleton).toBe("function");
  });
});
