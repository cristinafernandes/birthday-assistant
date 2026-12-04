# Birthdays App


## Project


- An app that stores people's birthdays, reminds me of coming birthdays and answers questions about people's birthdays.


## Business Requirements
- A mobile app (could be web to start with) that is let's the user save people's birthdays
- The app shows coming birthdays and has optional reminders of people's birthdays
- It has an assistant that the user can text or speak to to make new additions and ask questions about people's birthdays
- New birthdays can also be added manually in the app
- The app is connected to whatsapp so that the user can talk to the assistant through whatsapp


## Technical Details

- Create database as posgres
- implement backend in python
- Use uv to manage Python dependencies and to run all Python scripts and tools (e.g. `uv run pytest`, `uv run uvicorn ...`), never bare `python` or `pip`
- use an agent behind the chat assistant that decides whether to save data or to retrieve data from the DB according to the user's request. 
- No user management for the MVP
- Use popular libraries
- As simple as possible but with an elegant UI


## Testing rules (mandatory) 
- Every new feature or bug fix must include automated tests in `tests/`. 
- Test behaviour through public interfaces, not internals. 
- Bug fix = first write a failing test that reproduces the bug, then fix it. 
- Before saying a task is done, run the FULL suite: `npm test` (or `pytest`). 
- Never delete, skip, or weaken an existing test to make it pass. If an existing test seems wrong, stop and ask me. 
- Test commands: `npm test` (all), `npm test -- path/to/file` (one file).
- Never weaken, skip, or delete tests to get green


### End-to-end tests 
- For any new user-facing flow, add a Playwright test in `e2e/`. 
- Use role/label selectors or `data-testid`, never CSS paths. 
- No `waitForTimeout`. Wait on visible outcomes with `expect(...)`. 
- Set up state via `e2e/helpers/seed.ts`, not the UI. 
- Run `npm run test:e2e` before finishing any UI change.


## Strategy


1. Write plan with success criteria for each phase to be checked off to PLAN.md. Include project scaffolding, including .gitignore, and rigorous unit testing.
2. Execute the plan ensuring all criteria are met
3. Carry out extensive integration testing with Playwright or similar, fixing defects
4. Only complete when the MVP is finished and tested, with the server running and ready for the user
5. Update HOW_IT_WORKS.md whenever a change affects the project’s behavior, architecture, or workflows. Describe the current system, and remove explanations that are no longer accurate. 


## Coding standards


1. Use latest stable versions of libraries and idiomatic approaches as of today
2. Keep it simple - NEVER over-engineer, ALWAYS simplify, NO unnecessary defensive programming. No extra features - focus on simplicity.
3. Be concise. Keep README minimal. IMPORTANT: no emojis
4. When hitting issues, always identify root cause before trying a fix. Prove with evidence, then fix the root cause.


# Security


- If data must leave the app, always ask beforehand and always select options in the receiving parties to not keep the data and to not train on it.  
- Never expose, log, or commit secrets, credentials, private keys, or tokens.
- Never push. Commit only when I ask.


## Completion
- Before claiming done, report what changed and which checks passed, failed, or weren't run.
- Never claim verification that wasn't performed.




