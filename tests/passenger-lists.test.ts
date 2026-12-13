import assert from "node:assert/strict";
import test from "node:test";
import { passengerGroups, type Guest } from "../src/lib/passenger-lists";

const buses = [{ id: 1, label: "Bus A" }, { id: 2, label: "Bus B" }];
const stays = [{ id: 5, label: "Night 1" }, { id: 6, label: "Night 2" }];
const adult: Guest = {
  id: 1, name: "Nadia", type: "ADULT", reference: "UM-101", phone: "01000000101",
  contactOnly: false, needsSeat: true, vehicleId: 1, seat: "A10", lodging: true, rooms: { 5: "10", 6: "8" },
};
const guests: Guest[] = [
  adult,
  { ...adult, id: 2, name: "মীরা", seat: "A2", rooms: { 5: "2" }, contactOnly: true },
  { ...adult, id: 3, name: "Sam", vehicleId: 2, reference: "UM-102", phone: "", lodging: false, rooms: {} },
  { ...adult, id: 4, name: "Ava", type: "INFANT", needsSeat: false, vehicleId: undefined, seat: undefined },
  { ...adult, id: 5, name: "Ari", vehicleId: undefined, seat: undefined, rooms: {} },
];

test("passenger search matches names, references and formatted Bangla phone numbers", () => {
  const ids = (term: string) => passengerGroups(guests,buses,stays,"Passengers",0,term,false)[0].people.map(g => g.id);
  assert.deepEqual(ids(" মী "), [2]);
  assert.deepEqual(ids("NADIA"), [1]);
  assert.deepEqual(ids("um-102"), [3]);
  assert.deepEqual(ids("+৮৮০ ১০০০-০০০১০১").sort(), [1,2,4,5]);
});

test("bus groups separate vehicles, sort seats naturally and skip infants without seats", () => {
  const groups = passengerGroups(guests,buses,stays,"Bus seats",0,"",false);
  assert.deepEqual(groups.map(group => group.people.map(g => g.id)), [[2,1],[3],[5]]);
  assert.equal(passengerGroups(guests,buses,stays,"Bus seats",2,"",false).length,1);
});

test("rooms and gaps are scoped to a stay, including guests without a seat requirement", () => {
  const rooms = passengerGroups(guests,buses,stays,"Hotel rooms",0,"",false);
  assert.equal(rooms[0].people[0].id,2);
  assert.deepEqual(rooms[0].people.map(g => g.id).sort(),[1,2,4,5]);
  assert.deepEqual(passengerGroups(guests,buses,stays,"Hotel rooms",5,"",true)[0].people.map(g => g.id), [5]);
  assert.deepEqual(passengerGroups(guests,buses,stays,"Passengers",0,"",true)[0].people.map(g => g.id).sort(),[2,5]);
  assert.equal(passengerGroups(guests,buses,[],"Passengers",0,"",true)[0].people.length,4);
});
