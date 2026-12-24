// The survey's questions in order, and which ones a person needs to see.
export const CITY = { "delhi-ncr": "Delhi-NCR", bengaluru: "Bengaluru" };
export const HOME = { room: "Room or 1RK", "1bhk": "1 BHK", "2bhk": "2 BHK", "3bhk": "3 BHK or more" };
export const BACK = { all: "All of it", some: "Some of it", none: "Nothing", waiting: "Still waiting" };
export const REASON = {
  painting: "Painting",
  cleaning: "Cleaning",
  damage: "Damage or repairs",
  bills: "Unpaid bills",
  rent: "Unpaid rent",
  notice: "Notice period",
  other: "Something else",
  none_given: "No reason given",
};
export const TIME = { week: "Within a week", month: "Within a month", quarter: "1 to 3 months", longer: "More than 3 months" };
export const SEND = { yes: "Yes", no: "No", unsure: "Not sure" };

export const EMPTY = {
  city: null, area: "", homeType: null, movedOutYear: null, rent: null, deposit: null,
  back: null, returned: null, reasons: [], refundTime: null, hadPhotos: null, wouldSend: null,
};

export function stepsFor(a) {
  const steps = ["city", "home", "money", "back"];
  if (a.back === "some" || a.back === "none") steps.push("reasons");
  if (a.back === "all" || a.back === "some") steps.push("time");
  return [...steps, "photos", "send"];
}

// What is still wrong on this step, in words for the person. null = fine.
export function problemOn(step, a) {
  if (step === "city" && !a.city) return "Please choose a city.";
  if (step === "home") {
    if (!a.homeType) return "Please choose the type of home.";
    if (!a.movedOutYear) return "Please choose the year you moved out.";
  }
  if (step === "money") {
    if (!a.rent) return "Please enter the monthly rent.";
    if (a.rent < 1000 || a.rent > 1000000) return "Please check the rent. It should be between ₹1,000 and ₹10,00,000.";
    if (!a.deposit) return "Please enter the deposit.";
    if (a.deposit < 500) return "Please check the deposit. It looks too low.";
    if (a.deposit > a.rent * 24) return "The deposit is more than two years of rent. Please check both amounts.";
  }
  if (step === "back") {
    if (!a.back) return "Please choose one.";
    if (a.back === "some") {
      if (!a.returned) return "Please enter how much came back.";
      if (a.returned >= a.deposit) return "That is the full deposit or more. Choose “All of it”, or check the amount.";
    }
  }
  if (step === "reasons" && a.reasons.length === 0) return "Please choose at least one, or “No reason given”.";
  if (step === "time" && !a.refundTime) return "Please choose one.";
  if (step === "photos" && a.hadPhotos === null) return "Please choose one.";
  if (step === "send" && !a.wouldSend) return "Please choose one.";
  return null;
}

export function toReport(a) {
  const cut = a.back === "some" || a.back === "none";
  const returned = a.back === "all" ? a.deposit : a.back === "some" ? a.returned : 0;
  return {
    city: a.city, area: a.area.trim() || null, homeType: a.homeType, movedOutYear: a.movedOutYear,
    rent: a.rent, deposit: a.deposit, waiting: a.back === "waiting", returned,
    reasons: cut ? a.reasons : [], refundTime: returned ? a.refundTime : null,
    hadPhotos: a.hadPhotos, wouldSend: a.wouldSend,
  };
}

// The server names a field; this is the step where the person can fix it.
export const STEP_OF_FIELD = {
  city: "city", area: "city", homeType: "home", movedOutYear: "home", rent: "money", deposit: "money",
  returned: "back", reasons: "reasons", refundTime: "time", hadPhotos: "photos", wouldSend: "send",
};
