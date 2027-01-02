# How to help FieldForce DA

Thank you for your interest. Everyone is welcome, and small improvements count.

## Ways to help without writing code

- Try the demo and report anything confusing in [Issues](https://github.com/Tutor-DA/fieldforce/issues)
- Tell us in [Discussions](https://github.com/Tutor-DA/fieldforce/discussions) how your dealership or distribution business works
- Test the Android app on your phone with the [test plan](docs/DEVICE-TEST-PLAN.md)
- Correct or translate a guide

## Changing the code

1. For a big change, open an issue first, so that nobody's work is wasted.
2. Fork the repository and make a branch.
3. Run `npm run demo` to see it, and `npm test` to check it. All tests must pass. You need Node.js 24 or later.
4. Add a test when you change a rule about stock, money, access or location.
5. Open a pull request. Say what you changed, why, and how you checked it.

A maintainer reviews every pull request before it is added.

## Rules we keep

- **No secret tracking.** Location is recorded only during a shift the employee started, with a visible notification.
- **Companies stay separate.** Every database query must be limited to the signed-in company.
- **Money is stored as whole minor units** (paise, cents), never as decimals.
- **Stock can never be sold twice.** Reserve it in the same database transaction as the order.
- **Repeated requests must be safe**, because phones send again after a lost connection.
- **No real data.** Never add real names, phone numbers, locations, passwords or keys, also not in screenshots.
- **Few dependencies.** The server uses only Node.js. Discuss a new package before adding it.

AI tools may be used. You must understand and test what you send, and you are responsible for it.

## Licence of your work

When you send a contribution, you agree that it is under the [Apache License 2.0](LICENSE), as its section 5 describes. Send only work that you have the right to share.

## Joining the team

People who help regularly and carefully will be invited to become maintainers. TutorDA Private Limited leads the project and makes the final decision when people disagree.

Please also read our [code of conduct](CODE_OF_CONDUCT.md). Report security problems [privately](SECURITY.md).
