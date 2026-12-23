import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
   * Enables React's <ViewTransition>, used by the photography section to travel
   * downward from one album into the next instead of cutting to it.
   *
   * This is an experimental Next flag. It is worth the risk here because the
   * failure mode is benign: the View Transitions API degrades to nothing, so a
   * browser without support (or a visitor who has asked for reduced motion) gets
   * the plain instant navigation that was there before. Nothing depends on the
   * animation for the page to work.
   *
   * Remove this and the transitionTypes on the album links to go back.
   */
  experimental: {
    viewTransition: true,
  },
  images: {
    /*
     * Next 16 restricts optimisation to an allowlist of qualities, defaulting to
     * [75]. 75 is right for interface imagery, but the photography section is
     * showing large night frames with wide, smooth tonal gradients, and at 75
     * those band visibly. 90 is added for the photographs only: the portfolio
     * requests no quality at all and so continues to be served at 75.
     */
    qualities: [75, 90],
  },
};

export default nextConfig;
