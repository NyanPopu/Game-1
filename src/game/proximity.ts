import type {Game,Person} from './types';

/** Unknown legacy locations remain playable; they are not silently assigned a city. */
export function isAccessiblePerson(game:Game,person:Person):boolean {
 return person.currentCity==null||person.currentCity===game.world.currentCity;
}
export function proximityError(game:Game,person:Person):string|undefined {
 return isAccessiblePerson(game,person)?undefined:'Человек находится в другом поселении. Сначала отправляйтесь к нему.';
}
