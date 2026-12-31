---
title: AI-generated
description: Safe C++ for Clang was written by an AI coding agent. What that means for trusting it.
---

The compiler changes, std2, the tests, the tools and this website were
written by [Claude Code](https://www.anthropic.com/claude-code), an AI coding
agent. People chose the goal, set the order of work and made the design
decisions the proposal left open. The usual rule was to do what Rust does.

An agent's code can be wrong and look right, and a borrow checker that is
wrong lets bugs through silently. So it is checked against things the agent
didn't write: rustc, Polonius, Rust's library tests, the Circle compiler, the
proposal's own tests and Clang's test suite. [Evidence](/evidence/) has the
details. None of it is a proof.

## Using an agent with Safe C++

The project has a Claude Code plugin that teaches an agent the language and
std2, compiles each Safe C++ file the agent edits, and gives it the errors.
It is the [agent skill](https://github.com/safecpp/safecxx-agent-skill),
which other coding agents can use as well.
[Set up your environment](/guides/setup/#4-connect-your-ai-coding-agent)
says how to install it.
