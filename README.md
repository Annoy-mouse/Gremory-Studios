# Gremory Engine

**Gremory Studios — Private Slot Development Framework**

Gremory Engine is the shared SDK for building slot games at Gremory Studios. Use this repository to maintain the framework and review changes that could affect multiple games.

## Getting started

1. Make sure you have access to `XAkenoX/gremory-engine` on GitHub.
2. After the SDK is pushed, clone the repository:

   ```sh
   git clone https://github.com/XAkenoX/gremory-engine.git
   cd gremory-engine
   ```

3. Check the SDK configuration for runtime and package manager requirements. Add the install, run, and test commands here once they have been verified on a clean checkout.

## Working on the engine

- Create a branch for each change and open a pull request for review. Explain what changed, how you tested it, and which games or integrations could be affected.
- Include a migration example when changing a shared API or configuration format.
- For changes to game math, payouts, or random number generation, document the expected behavior and include reproducible checks.
- Keep title-specific assets and logic in their game projects. Describe the use case when proposing shared behavior.
- Keep credentials, API keys, and production configuration out of Git.

## Reporting an issue

Include the SDK version or commit, the affected game or integration, steps to reproduce the issue, and the expected and actual results. For game-state bugs, include the smallest test case that reproduces the issue.
