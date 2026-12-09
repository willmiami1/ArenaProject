import { describe, expect, it } from "vitest";
import {
  futureEventFlyers,
  pastEventWinnerFlyers,
} from "./publicFlyers";

describe("public flyer categories", () => {
  it("lists the upcoming event flyers soonest first", () => {
    expect(futureEventFlyers).toEqual([
      {
        src: "./december-12-rope-for-doc-tribute-flyer.png",
        alt: "Destiny Ranch Arena Memorial Tribute and Fundraiser for Doc Wilber flyer — Rope for Doc, new date Saturday December 12th, Cowboy Church 9:30 AM, rope 10:00 AM, #9 Slide, $40 per roper, pick or draw, 3 heads, followed by a #9 Slide Round Robin capped at 6 with 12 per side, $200, 3 heads, 50% payback, all proceeds go to Doc's family, buckles, shirts and hats to best 3 teams, free burgers, hot dogs and beverages, donate at gofund.me/dd4c1e7e3 if you cannot attend, presented with Tomahawk Saddlery, 2549 E C 476 Bushnell FL 33513, 954-520-2631",
      },
      {
        src: "./december-20-christmas-roping-flyer.png",
        alt: "Destiny Ranch Arena Christmas Roping flyer — Sunday December 20th, gates 8 AM, books 9 AM, rope 10 AM, 9.5 drawpot capped at 5.5, draw 6 for $300, add pick or draw $50, 3 heads, incentive on #6, 50% payback plus $1,200 gift card for the 12 best ranked ropers, buckles to top 3 teams and 3 best headers and heelers, followed by goat roping, Brazilian food trucks, Tomahawk Saddlery, family fun, reserve your spot at www.destinyrancharena.com or call/text Will 954-520-2631, 2549 E C 476 Bushnell FL",
      },
      {
        src: "./january-9-10-team-roping-weekend-flyer.png",
        alt: "Destiny Ranch Arena Team Roping Weekend flyer — Saturday January 9th #10.5 and Sunday January 10th #8.5, books 8:30 AM, rope 9:30 AM, draw 2 for $200, add pick or draw $100, 4 heads Saturday and 3 heads Sunday, 60% payback, up to $100,000 weekend payout, buckles to 1st, 2nd, 3rd on both days, two $15,000 12 x 6 ft LED screens for the high point roper of each day with 200 teams each day, food truck, family fun",
      },
    ]);
  });

  it("keeps the winners flyers in the past winners category, newest first", () => {
    expect(pastEventWinnerFlyers).toEqual([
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
