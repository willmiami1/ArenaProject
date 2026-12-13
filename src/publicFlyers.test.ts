import { describe, expect, it } from "vitest";
import {
  futureEventFlyers,
  pastEventWinnerFlyers,
} from "./publicFlyers";

describe("public flyer categories", () => {
  it("lists the upcoming event flyers soonest first", () => {
    expect(futureEventFlyers).toEqual([
      {
        src: "./december-20-christmas-roping-flyer-v2.png",
        alt: "Destiny Ranch Arena Christmas Roping flyer — Sunday December 20th, gates 8 AM, books 9 AM, rope 10 AM, 9.5 drawpot capped at 5.5, draw 6 for $300, add pick or draw $50, 3 heads, incentive on #6, buckle to 3 best headers and heelers, followed by goat roping, Brazilian food trucks, Tomahawk Saddlery, family fun, reserve your spot at www.destinyrancharena.com or call/text Will 954-520-2631, 2549 E C 476 Bushnell FL",
      },
    ]);
  });

  it("keeps the winners flyers in the past winners category, newest first", () => {
    expect(pastEventWinnerFlyers).toEqual([
      {
        src: "./december-12-winners-flyer.png",
        alt: "Destiny Ranch Arena Saturday December 12 Team Roping winners flyer — Doc's Roping, 1st Drew Boies x Bronc Boies, 2nd Damian Valdera & Dylon Devine, 3rd Coy Muller & Will Faria, Round Robin 1st Mark Newsome & Lawson Horner, 2nd Antonio Bissoli & Daniel Teixeira, 3rd Antonio Bissoli & Cade Russo, next roping Sunday Dec 20th",
      },
      {
        src: "./december-6-winners-flyer.png",
        alt: "Destiny Ranch Arena Sunday December 6 Team Roping winners flyer — #6 The Rookie, 1st Theodore Gomez & Jake Freeman, 2nd Pete Molinelli & Jimmy Willians, 3rd Dawn Falisi x Matt Lucas, Round Robin winner Kadu Amaral & Theodore Gomez, next roping Dec 13th",
      },
      {
        src: "./october-17-winners-flyer.png",
        alt: "Destiny Ranch Arena Saturday October 17 Team Roping winners flyer — 9 Slide Round Robin, 1st Jorge Pinheiro & Hazael Rodriguez, 2nd Enrique Hernandez & Kadu Amaral, 3rd Sean Nyberge x Kadu Amaral, next roping Nov 20th",
      },
      {
        src: "./september-25-winners-flyer.jpg",
        alt: "Destiny Ranch Arena Friday September 25 Team Roping winners flyer — 9 Slide Round Robin, 1st Jerry Vandermaas & John Hudson, 2nd Tyle Upshaw & Michael Dudash, 3rd Doug Pence x Kadu Amaral, Incentive #7 Tyler Upshaw & Jason Bell, next roping Oct 17th",
      },
      {
        src: "./august-30-winners-flyer.png",
        alt: "Destiny Ranch Arena Sunday August 30 Team Roping winners flyer — 1st Harrison Teixeira x Kadu Amaral, 2nd Harrison Teixeira x Marcos Machado, 3rd Harrison Teixeira x Tony Lazo, next roping Sept 11",
      },
      {
        src: "./august-21-winners-flyer.jpg",
        alt: "Destiny Ranch Arena August 21 Round Robin winners",
      },
      {
        src: "./august-7-flyer.jpg",
        alt: "Destiny Ranch Arena August 7 #10 Slide winners",
      },
    ]);
  });
});
