import { ACCESSORIES, type AccessoryId } from "@turbo-kids/shared";

const PROFILE_KEY = "tk-profile-v1";

export interface PlayerProfile {
  coins: number;
  owned: AccessoryId[];
}

const VALID_IDS = new Set(ACCESSORIES.map((accessory) => accessory.id));

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { coins: 0, owned: [] };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const owned = Array.isArray(parsed.owned)
      ? Array.from(new Set(parsed.owned.filter((id): id is AccessoryId => VALID_IDS.has(id as AccessoryId))))
      : [];
    return {
      coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
      owned,
    };
  } catch {
    return { coins: 0, owned: [] };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ coins: Math.max(0, Math.floor(profile.coins)), owned: profile.owned }),
    );
  } catch {
    /* armazenamento indisponível */
  }
}

export function addCoins(profile: PlayerProfile, amount: number): PlayerProfile {
  profile.coins = Math.max(0, profile.coins + Math.floor(amount));
  saveProfile(profile);
  return profile;
}

export function buyAccessory(profile: PlayerProfile, id: AccessoryId): { ok: boolean; message: string } {
  const accessory = ACCESSORIES.find((item) => item.id === id);
  if (!accessory) return { ok: false, message: "Acessório desconhecido." };
  if (profile.owned.includes(id)) return { ok: false, message: "Você já tem este acessório." };
  if (profile.coins < accessory.price) {
    return { ok: false, message: `Faltam ${accessory.price - profile.coins} moedas para comprar ${accessory.name}.` };
  }
  profile.coins -= accessory.price;
  profile.owned.push(id);
  saveProfile(profile);
  return { ok: true, message: `${accessory.name} instalado no seu kart!` };
}

export function hasAccessory(profile: PlayerProfile, id: AccessoryId): boolean {
  return profile.owned.includes(id);
}

export function resetProfile(): PlayerProfile {
  const profile: PlayerProfile = { coins: 0, owned: [] };
  saveProfile(profile);
  return profile;
}
