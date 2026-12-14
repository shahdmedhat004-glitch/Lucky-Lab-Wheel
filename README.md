# Lucky Lab Wheel

Create a wheel with exactly 10 wedges using ONE display array in a single configuration section at the top of one file.

Use this exact array:

[
"CBC free",
"10% off",
"15% off",
"150 EGP off",
"MetaCheck free",
"CBC free",
"10% off",
"15% off",
"150 EGP off",
"MetaCheck free"
]

IMPORTANT:

MetaCheck free is DISPLAY ONLY and must NEVER be awarded.

Only CBC free, 10% off, 15% off, and 150 EGP off are eligible winning prizes.

Select randomly and equally from the four eligible prize types.

Each eligible prize must have exactly 25% winning probability.

MetaCheck must have 0% winning probability.

Calculate the wheel's final rotation using the actual selected wedge index.

The pointer must land precisely on the selected wedge.

The announced prize must always match the selected wedge.

Keep all prize names and display configuration in this single array.

Add this result description:
"150 EGP off": "Enjoy 150 EGP off your laboratory tests."

Update the result screen, database validation, saved prize records, and CSV export to support the new prize.

(Attached: the Gold's Gym Elite Shaikh Zayed logo and the Tarek Lab logo.)

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/54e442d4-19ad-4bba-b809-d24412ee14e6).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
