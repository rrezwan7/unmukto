import assert from "node:assert/strict";
import { test } from "node:test";
import { customerReturnTo } from "../src/lib/customer-return";

test("customer sign-in returns to the selected public departure", () => {
  assert.equal(customerReturnTo("/tours/river-tour#departure-12"), "/tours/river-tour?reserve=12#departure-12");
  assert.equal(customerReturnTo("/tours/river-tour?next=/admin#unrelated"), "/tours/river-tour");
});

test("customer sign-in rejects external redirects and admin destinations", () => {
  for (const value of [undefined, "/admin", "//other.example/tours/river", "/\\other.example/tours/river", "https://other.example/tours/river"]) {
    assert.equal(customerReturnTo(value), "/account/bookings");
  }
});

test("checkout keeps only valid room and traveller counts across Google sign-in", () => {
  const checkout = "/tours/river?reserve=12&party=4,2,1,0";
  assert.equal(customerReturnTo(checkout + "&email=private#extra"), checkout);
  for (const party of ["0,2,1,1", "1,0,1,0", "1,20,1,0", "1,1,0,-1", "1,1,1,0,2", "1,2,1,0%26next=/admin"]) {
    assert.equal(customerReturnTo("/tours/river?reserve=12&party=" + party), "/tours/river");
  }
});

test("saved tours can resume after sign-in without allowing arbitrary account redirects", () => {
  assert.equal(customerReturnTo("/account/saved"), "/account/saved");
  assert.equal(customerReturnTo("/account/saved?next=/admin"), "/account/bookings");
});
