import { MonthData, YearDocument } from "@/types/calendar";
import { DEFAULT_MONTH_NOTE } from "@/lib/calendarMath";

export const SEEDED_2026_EMAILS = new Set([
  "bak2skool33@gmail.com",
  "allenmyshae@gmail.com",
]);

export function isSeeded2026Email(email: string | null | undefined): boolean {
  if (!email) return false;
  return SEEDED_2026_EMAILS.has(email.trim().toLowerCase());
}

export function createBlankMonthData(): MonthData {
  return {
    cells: {},
    notes: DEFAULT_MONTH_NOTE,
  };
}

export function createBlankYearDocument(year: number): YearDocument {
  const months: Record<string, MonthData> = {};
  for (let m = 0; m < 12; m++) {
    months[String(m)] = createBlankMonthData();
  }
  return {
    year,
    months,
    updatedAt: new Date().toISOString(),
  };
}

const GRANNY_2026_AUG_TO_DEC: Record<string, MonthData> = {
  "7": {
    "cells": {
      "prev-31": {
        "text": "6p.m. Fish Fry",
        "color": "red"
      },
      "1": {
        "text": "10 a.m. AA mtg\n9 a.m. workshop\n6p.m. to 8 p.m.\nNight N White\nBellvue NE"
      },
      "2": {
        "text": "10 a.m. End Conf.\n1:30 Dinner served\n\n7pm Corner Stone\nService"
      },
      "4": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "5": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "6": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "7": {
        "text": "\n\n\n7 p.m. CornerStone \nservice"
      },
      "8": {
        "text": "10 a.m AA mtg\n\n9 a.m. Church \npic nic & book\nbag give a way"
      },
      "9": {
        "text": "\n\n5:30 p.m. serve C.S\nChurch\n7pm C.S service"
      },
      "11": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "12": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "13": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "14": {
        "text": "\n\n\n7 p.m. CornerStone \nservice"
      },
      "15": {
        "text": "10 a.m. AA mtg\n----------\n11 a.m. deacon's\nmeeting\n3pm Rehearsal "
      },
      "16": {
        "text": "FASTING & \nPRAYER ALL\n WK thru the\n8/23rd",
        "color": "red"
      },
      "17": {
        "text": "\n\n      ***"
      },
      "18": {
        "text": "10a.m. C.S.\n Bible Study\n\n****"
      },
      "19": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study\n****"
      },
      "20": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass\n****"
      },
      "21": {
        "text": "6p.m. Combine\nREVIVAL start\n------------\n Women Fellowship\nCNLD"
      },
      "22": {
        "text": "10 a.m. AA mtg\n-----------\n3 pm Rehursal\n6p.m. REVIVAL"
      },
      "23": {
        "text": "End of REVIVAL\n-------\n7 p.m. Corner \nStone Service"
      },
      "25": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "26": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "27": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "28": {
        "text": "\n\n7 p.m. CornerStone\nservice"
      },
      "29": {
        "text": "\n\n3pm Rehursal"
      },
      "30": {
        "text": "10 a.m. 5th\nsunday WOMEN \nDAY\n--------------\n5:30 pm serve C.S."
      }
    },
    "notes": "NOTES: Make sure to press \"CTRL and ENTER\" to get next line in a text box!! \"CTRL and P\" to print",
    "overflowLabels": {
      "prev-30": "30",
      "prev-31": "31",
      "next-1": "1"
    }
  },
  "8": {
    "cells": {
      "1": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "2": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "3": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "5": {
        "text": "10 a.m. AA mtg\n3p rehursal"
      },
      "6": {
        "text": "Communion\n\n7pm Corner Stone\nService"
      },
      "8": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "9": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "10": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "11": {
        "text": "\n\n\n7 p.m. CornerStone \nservice"
      },
      "12": {
        "text": "10 a.m AA mtg\n\n6pm  Anniversary"
      },
      "13": {
        "text": "\n\n5:30 p.m. serve C.S\nChurch\n7pm C.S service"
      },
      "15": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "16": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "17": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "18": {
        "text": "\n\n7p.m. C.S. svc\n------------\n Women Fellowship\n"
      },
      "19": {
        "text": "10 a.m. AA mtg\n----------\n11 a.m. deacon's\nmeeting\n3pm Rehursal"
      },
      "20": {
        "text": "communion"
      },
      "21": {
        "text": "\n\n      ***"
      },
      "22": {
        "text": "10a.m. C.S.\n Bible Study\n\n****"
      },
      "23": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study\n****"
      },
      "24": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass\n****"
      },
      "25": {
        "text": "\n\n7p.m. C. S svc\n------------\n "
      },
      "26": {
        "text": "10 a.m. AA mtg\n-----------\n3 pm Rehursal\n"
      },
      "27": {
        "text": "\n-------\n7 p.m. Corner \nStone Service"
      },
      "29": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "30": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      }
    },
    "notes": "Make sure to press \"CTRL and ENTER\" to get next line in a text box!! "
  },
  "9": {
    "cells": {
      "1": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "2": {
        "text": "\n\n\n7pm C.S svc"
      },
      "3": {
        "text": "10 a.m. AA mtg\n"
      },
      "4": {
        "text": "\n\n7pm Corner Stone\nService"
      },
      "6": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "7": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "8": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "9": {
        "text": "\n\n\n7 p.m. CornerStone \nservice"
      },
      "10": {
        "text": "10 a.m AA mtg\n\n"
      },
      "11": {
        "text": "\n\n5:30 p.m. serve C.S\nChurch\n7pm C.S service"
      },
      "13": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "14": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "15": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "16": {
        "text": " \n\n7 pm C.S svc\n-------\nWomen Fellowship"
      },
      "17": {
        "text": "10 a.m. AA mtg\n----------\n11 a.m. deacon's\nmeeting\n3pm Rehursal"
      },
      "18": {
        "text": "\n\n\n5:30 C.S. svc &\nmeal"
      },
      "19": {
        "text": "\n\n      ***"
      },
      "20": {
        "text": "10a.m. C.S.\n Bible Study\n\n****"
      },
      "21": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study\n****"
      },
      "22": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass\n****"
      },
      "23": {
        "text": "\n7p.m. C. S. svc\n------------\n\n"
      },
      "24": {
        "text": "10 a.m. AA mtg\n-----------\n3 pm Rehursal\nHarvest Feast"
      },
      "25": {
        "text": "-------\n7 p.m. Corner \nStone Service"
      },
      "27": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "28": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "29": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "30": {
        "text": "\n\n7 p.m. CornerStone\nservice"
      },
      "31": {
        "text": "\n\n3pm Rehursal"
      }
    },
    "notes": "Make sure to press \"CTRL and ENTER\" to get next line in a text box!! "
  },
  "10": {
    "cells": {
      "3": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "4": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "5": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "6": {
        "text": "6p.m. Fish Fry"
      },
      "7": {
        "text": "10 a.m. AA mtg\n"
      },
      "8": {
        "text": "\n\n7pm Corner Stone\nService"
      },
      "10": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "11": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "12": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "13": {
        "text": "\n\n\n7 p.m. CornerStone \nservice"
      },
      "14": {
        "text": "10 a.m AA mtg\n\n"
      },
      "15": {
        "text": "\n\n5:30 p.m. serve C.S\nChurch\n7pm C.S service"
      },
      "17": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "18": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "19": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "20": {
        "text": "\n7p.m. C. S. service\n------------\n Women Fellowship"
      },
      "21": {
        "text": "10 a.m. AA mtg\n----------\n11 a.m. deacon's\nmeeting\n3pm Rehursal"
      },
      "22": {
        "text": "\n\n\n5:30 pm C.S.svc\n & meal"
      },
      "23": {
        "text": "\n\n      ***"
      },
      "24": {
        "text": "10a.m. C.S.\n Bible Study\n\n****"
      },
      "25": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study\n****"
      },
      "26": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass\n****"
      },
      "27": {
        "text": "\n\n\n7p.m. C. S. svc\n"
      },
      "28": {
        "text": "10 a.m. AA mtg\n-----------\n3 pm Rehursal"
      },
      "29": {
        "text": "\n-------\n7 p.m. Corner \nStone Service"
      }
    },
    "notes": "Make sure to press \"CTRL and ENTER\" to get next line in a text box!! "
  },
  "11": {
    "cells": {
      "1": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "2": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "3": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "4": {
        "text": "6p.m. Fish Fry"
      },
      "5": {
        "text": "10 a.m. AA mtg\n9 a.m. workshop\n6p.m. to 8 p.m.\nNight N White\nBelview NE"
      },
      "6": {
        "text": "10 a.m. End Conf.\n1:30 Dinner served\n\n7pm Corner Stone\nService"
      },
      "8": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "9": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "10": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "11": {
        "text": "\n\n\n7 p.m. CornerStone \nservice"
      },
      "12": {
        "text": "10 a.m AA mtg\n\n9 a.m. Church \npic nic & book\nbag give a way"
      },
      "13": {
        "text": "\n\n5:30 p.m. serve C.S\nChurch\n7pm C.S service"
      },
      "15": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "16": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "17": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      },
      "18": {
        "text": "\n\n\n7 p.m. CornerStone \nservice"
      },
      "19": {
        "text": "10 a.m. AA mtg\n----------\n11 a.m. deacon's\nmeeting\n3pm Rehursal"
      },
      "20": {
        "text": "FASTING & \nPRAYER ALL\n WK thru the\n8/23rd"
      },
      "21": {
        "text": "\n\n      ***"
      },
      "22": {
        "text": "10a.m. C.S.\n Bible Study\n\n****"
      },
      "23": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study\n****"
      },
      "24": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass\n****"
      },
      "25": {
        "text": "6p.m. Combine\nREVIVAL start\n------------\n Women Fellowship\nCNLD"
      },
      "26": {
        "text": "10 a.m. AA mtg\n-----------\n3 pm Rehursal\n6p.m. REVIVAL"
      },
      "27": {
        "text": "End of REVIVAL\n-------\n7 p.m. Corner \nStone Service"
      },
      "29": {
        "text": "10a.m. C.S.\n Bible Study"
      },
      "30": {
        "text": "\n6p.m. 7:30 p.m.\n Shiloh Prayer \nBible Study"
      },
      "31": {
        "text": "10 a.m. Come \nThirsty B. S.\nClass"
      }
    },
    "notes": "Make sure to press \"CTRL and ENTER\" to get next line in a text box!! "
  }
};

export function createSeeded2026YearDocument(): YearDocument {
  const doc = createBlankYearDocument(2026);
  for (const [monthIdx, monthData] of Object.entries(GRANNY_2026_AUG_TO_DEC)) {
    doc.months[monthIdx] = JSON.parse(JSON.stringify(monthData));
  }
  return doc;
}
