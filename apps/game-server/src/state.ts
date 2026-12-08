import { Schema, type, MapSchema } from "@colyseus/schema";

/** Campos sincronizados de cada piloto. */
export class PlayerState extends Schema {
  @type("string") nickname = "";
  @type("string") character = "lion";
  @type("string") vehicle = "sport";

  @type("number") x = 0;
  @type("number") z = 0;
  @type("number") heading = 0;
  @type("number") speed = 0;

  @type("uint8") lap = 0;
  @type("uint8") place = 0;
  @type("number") progress = 0;

  @type("boolean") finished = false;
  @type("number") finishTime = 0;

  @type("uint16") score = 0;
  @type("uint16") coins = 0;
  @type("string") item = "";

  @type("number") boost = 0;
  @type("number") shield = 0;
  @type("number") magnet = 0;
  @type("number") star = 0;

  @type("boolean") connected = true;
  @type("boolean") ready = false;
  @type("uint8") challengesCorrect = 0;
  @type("uint8") itemsUsed = 0;
}

/** Estado completo da sala. O Colyseus sincroniza apenas o que muda (20 Hz). */
export class RoomState extends Schema {
  @type("string") roomCode = "";
  @type("string") roomName = "";
  @type("string") trackId = "parque-turbo";
  @type("string") phase = "waiting";
  @type("string") difficulty = "facil";

  @type("uint8") laps = 3;
  @type("uint8") maxPlayers = 30;
  @type("uint8") countdown = 0;
  @type("number") raceTime = 0;
  @type("number") maxRaceSeconds = 240;
  @type("uint8") spectators = 0;
  @type("boolean") locked = false;
  @type("boolean") challengesEnabled = true;

  @type("string") activeEvent = "";
  @type("number") eventRemaining = 0;

  @type("string") challengeJson = "";
  @type("number") challengeRemaining = 0;

  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}
