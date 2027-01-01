// Beräkningskod från morgansundsvallmakers/markeskollen, src/lib/ (kopierad och typstrippad).

// badgeEvaluation.ts
export const LEVEL_LABEL = {
    ingen: "Ingen nivå",
    brons: "Brons",
    silver: "Silver",
    guld: "Guld"
};
export function evaluateBadge(badge, input) {
    const thresholds = badge.thresholds[input.weaponGroup]?.[input.seriesCount];
    if (!thresholds) {
        throw new Error("Ogiltig kombination av vapengrupp och omfattning.");
    }
    let level = "ingen";
    if (input.score >= thresholds.guld) level = "guld";
    else if (input.score >= thresholds.silver) level = "silver";
    else if (input.score >= thresholds.brons) level = "brons";
    let nextLevel = null;
    let pointsToNext = null;
    if (level === "ingen") {
        nextLevel = "brons";
        pointsToNext = thresholds.brons - input.score;
    } else if (level === "brons") {
        nextLevel = "silver";
        pointsToNext = thresholds.silver - input.score;
    } else if (level === "silver") {
        nextLevel = "guld";
        pointsToNext = thresholds.guld - input.score;
    }
    return {
        badge,
        input,
        level,
        nextLevel,
        pointsToNext
    };
}


// field.ts
export const fieldBadge = {
    id: "field",
    name: "Fältskyttemärket",
    discipline: "Fält",
    weaponGroups: [
        "A",
        "B",
        "C",
        "R"
    ],
    seriesCounts: [
        6,
        7,
        8,
        9,
        10
    ],
    thresholds: {
        A: {
            6: {
                brons: 19,
                silver: 23,
                guld: 27
            },
            7: {
                brons: 22,
                silver: 27,
                guld: 31
            },
            8: {
                brons: 25,
                silver: 31,
                guld: 36
            },
            9: {
                brons: 29,
                silver: 36,
                guld: 41
            },
            10: {
                brons: 32,
                silver: 40,
                guld: 46
            }
        },
        B: {
            6: {
                brons: 22,
                silver: 27,
                guld: 31
            },
            7: {
                brons: 25,
                silver: 31,
                guld: 36
            },
            8: {
                brons: 29,
                silver: 36,
                guld: 41
            },
            9: {
                brons: 32,
                silver: 40,
                guld: 46
            },
            10: {
                brons: 36,
                silver: 45,
                guld: 51
            }
        },
        C: {
            6: {
                brons: 22,
                silver: 27,
                guld: 31
            },
            7: {
                brons: 25,
                silver: 31,
                guld: 36
            },
            8: {
                brons: 29,
                silver: 36,
                guld: 41
            },
            9: {
                brons: 32,
                silver: 40,
                guld: 46
            },
            10: {
                brons: 36,
                silver: 45,
                guld: 51
            }
        },
        R: {
            6: {
                brons: 20,
                silver: 25,
                guld: 29
            },
            7: {
                brons: 23,
                silver: 29,
                guld: 34
            },
            8: {
                brons: 27,
                silver: 34,
                guld: 38
            },
            9: {
                brons: 30,
                silver: 38,
                guld: 44
            },
            10: {
                brons: 34,
                silver: 42,
                guld: 49
            }
        }
    }
};


// militaryRapid.ts
export const militaryRapidBadge = {
    id: "military-rapid",
    name: "Militär snabbmatch",
    discipline: "Militär snabbmatch",
    weaponGroups: [
        "A",
        "B",
        "C",
        "R"
    ],
    seriesCounts: [
        1
    ],
    thresholds: {
        A: {
            1: {
                brons: 377,
                silver: 454,
                guld: 515
            }
        },
        B: {
            1: {
                brons: 391,
                silver: 472,
                guld: 543
            }
        },
        C: {
            1: {
                brons: 404,
                silver: 481,
                guld: 550
            }
        },
        R: {
            1: {
                brons: 388,
                silver: 467,
                guld: 532
            }
        }
    }
};


// pointsField.ts
const THRESHOLDS = {
    A: {
        brons: 52,
        silver: 65,
        guld: 75
    },
    B: {
        brons: 60,
        silver: 75,
        guld: 86
    },
    C: {
        brons: 60,
        silver: 75,
        guld: 86
    },
    R: {
        brons: 56,
        silver: 70,
        guld: 80
    }
};
export function evaluatePointsField(weaponGroup, score, maxScore) {
    if (!Number.isInteger(score) || score < 0) {
        throw new Error("Uppnådd poäng måste vara ett heltal som är 0 eller högre.");
    }
    if (!Number.isInteger(maxScore) || maxScore <= 0) {
        throw new Error("Maximal poäng måste vara ett heltal som är högre än 0.");
    }
    if (score > maxScore) {
        throw new Error("Uppnådd poäng kan inte vara högre än maximal poäng.");
    }
    const percentage = score / maxScore * 100;
    const thresholds = THRESHOLDS[weaponGroup];
    let level = "ingen";
    if (percentage >= thresholds.guld) level = "guld";
    else if (percentage >= thresholds.silver) level = "silver";
    else if (percentage >= thresholds.brons) level = "brons";
    let nextLevel = null;
    let requiredScoreForNext = null;
    if (level === "ingen") {
        nextLevel = "brons";
        requiredScoreForNext = Math.ceil(thresholds.brons * maxScore / 100);
    } else if (level === "brons") {
        nextLevel = "silver";
        requiredScoreForNext = Math.ceil(thresholds.silver * maxScore / 100);
    } else if (level === "silver") {
        nextLevel = "guld";
        requiredScoreForNext = Math.ceil(thresholds.guld * maxScore / 100);
    }
    const pointsToNext = requiredScoreForNext === null ? null : Math.max(0, requiredScoreForNext - score);
    return {
        weaponGroup,
        score,
        maxScore,
        percentage,
        level,
        nextLevel,
        requiredScoreForNext,
        pointsToNext
    };
}


// precision.ts
export const precisionBadge = {
    id: "precision",
    name: "Precisionsskyttemärket",
    discipline: "Precision",
    weaponGroups: [
        "A",
        "B",
        "C"
    ],
    seriesCounts: [
        6,
        7,
        8,
        9,
        10
    ],
    thresholds: {
        A: {
            6: {
                brons: 194,
                silver: 231,
                guld: 262
            },
            7: {
                brons: 226,
                silver: 269,
                guld: 305
            },
            10: {
                brons: 322,
                silver: 383,
                guld: 434
            }
        },
        B: {
            6: {
                brons: 200,
                silver: 237,
                guld: 274
            },
            7: {
                brons: 233,
                silver: 276,
                guld: 319
            },
            10: {
                brons: 332,
                silver: 393,
                guld: 454
            }
        },
        C: {
            6: {
                brons: 206,
                silver: 243,
                guld: 280
            },
            7: {
                brons: 240,
                silver: 283,
                guld: 326
            },
            10: {
                brons: 342,
                silver: 403,
                guld: 464
            }
        }
    }
};


// För 8 och 9 serier: skala tioseriegränsen och avrunda uppåt till heltal.
for (const group of precisionBadge.weaponGroups) {
  const thresholds = precisionBadge.thresholds[group];
  const ten = thresholds[10];
  for (const count of [8, 9]) {
    thresholds[count] = {
      brons: Math.ceil(ten.brons * count / 10),
      silver: Math.ceil(ten.silver * count / 10),
      guld: Math.ceil(ten.guld * count / 10),
    };
  }
}
