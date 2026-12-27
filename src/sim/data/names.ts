import type { Nation, Rng } from '../../shared/index.ts';

/** Ordinary names of the time, put together at random. No real person is meant. */
const words = (text: string): string[] => text.trim().split(/\s*,\s*/);

export const firstNames: Record<Nation, string[]> = {
  us: words(`James, Robert, John, William, Richard, Charles, George, Joseph, Edward, Thomas, Donald, Frank, Harold, Paul, Raymond, Walter, Jack,
    Henry, Kenneth, Arthur, Albert, Harry, Ralph, Eugene, Howard, Carl, Louis, Clarence, Earl, Roy, Fred, Joe, Francis, Lawrence, Herbert, Leonard,
    Ernest, Stanley, Anthony, Alfred, Samuel, Bernard, Leo, Norman, Melvin, Vincent, Lloyd, Warren, Leroy, Clifford, Theodore, Russell, Marvin, Gordon,
    Lester, Cecil, Floyd, Chester, Elmer, Vernon, Edwin, Glenn, Milton, Wallace, Everett, Orville, Wilbur, Homer, Virgil, Alvin, Leon, Oscar, Rudolph, Irving,
    Morris, Sidney, Jerome, Roland, Emmett, Hubert, Dale, Wayne, Curtis, Luther, Clyde, Percy, Edgar, Roscoe, Julius, Salvatore, Dominic, Stephen, Philip,
    Benjamin, Matthew`),
  de: words(`Hans, Karl, Heinz, Werner, Kurt, Günter, Helmut, Horst, Gerhard, Walter, Herbert, Rudolf, Willi, Otto, Ernst, Fritz, Erich, Paul,
    Friedrich, Josef, Franz, Georg, Alfred, Hermann, Siegfried, Rolf, Johann, Heinrich, Wolfgang, Klaus, Erwin, Alois, Max, Richard, Bruno, Emil,
    Anton, Konrad, Dieter, Manfred, Egon, Theo, Martin, Ludwig, Reinhard, Albert, Lothar, Gustav, Arno, Bernhard, August, Artur, Eduard, Ewald, Ferdinand,
    Gottfried, Hubert, Hugo, Jakob, Jürgen, Kaspar, Leopold, Matthias, Michael, Norbert, Oskar, Peter, Philipp, Robert, Stefan, Ulrich, Viktor, Waldemar,
    Wendelin, Wilhelm, Xaver`),
  su: words(`Ivan, Nikolai, Aleksandr, Vasily, Mikhail, Pyotr, Aleksei, Dmitry, Sergei, Pavel, Andrei, Grigory, Fyodor, Viktor, Boris, Yakov, Stepan,
    Konstantin, Anatoly, Semyon, Leonid, Taras, Mykola, Yegor, Ilya, Maksim, Kuzma, Afanasy, Arkady, Artyom, Daniil, Denis, Efim, Evgeny, Gennady, Georgy,
    Gleb, Ignat, Innokenty, Iosif, Kirill, Kliment, Luka, Makar, Matvei, Nazar, Oleg, Ostap, Prokhor, Rodion, Roman, Savely, Spiridon, Terenty, Timofei,
    Trofim, Valentin, Veniamin, Vladimir, Yevdokim, Yury, Zakhar`),
};

export const lastNames: Record<Nation, string[]> = {
  us: words(`Miller, Baker, Kowalski, Novak, Russo, Olson, Peterson, Hughes, Bennett, Murphy, Sullivan, Romano, Schultz, Hansen, Walker, Carter,
    Reynolds, Fisher, Greene, Bailey, Harper, Dawson, Mercer, Whitfield, Doyle, Quinn, Gallagher, Kaminski, Petrov, Lindqvist, Larsen, Moretti, Costa,
    Esposito, Garcia, Martinez, Ortega, Begay, Thompson, Perkins, Webb, Tucker, Crawford, Boone, Hollis, Pruitt, Lambert, Fontaine, Boudreaux, Tate,
    Haskins, Keller, Vogel, Weiss, Goldberg, Rosen, Feldman, Chapman, Burke, Nolan, Reilly, Conway, Briggs, Stokes, Hatcher, Mullins, Coleman, Barrett,
    Ferris, Jarvis, Kirby, Lowell, Marsh, Neal, Osborne, Pike, Ramsey, Sawyer, Trent, Underhill, Vance, Wyatt, Yates, Zeller, Dombrowski, Hruska,
    Jensen, Kemp, Lyons, McBride, McCabe, Nash, Pagano, Rizzo, Sandoval, Tobin, Upton, Varga, Wozniak, Abbott, Acosta, Atwood, Ballard, Becker, Benson,
    Bianchi, Blackwell, Bradford, Brennan, Buckley, Callahan, Carlson, Cassidy, Chavez, Clayton, Connolly, Cooper, Daley, Danielson, Delgado, Dixon, Donnelly,
    Drexler, Dugan, Eklund, Ellison, Falk, Farrell, Ferrara, Fletcher, Foley, Fuller, Gentry, Gibson, Graves, Grimes, Halvorsen, Hanley, Hargrove, Hayes,
    Hendricks, Holloway, Horvath, Hubbard, Ingram, Jacobs, Kearney, Kendrick, Kessler, Kovacs, Lachance, Langley, Lombardi, Lucero, Mahoney, Malone, Marino,
    Maxwell, McGrath, McKenna, Medina, Morrow, Mueller, Nichols, Nordstrom, Norris, Oakley, Pacheco, Palmer, Parrish, Pearson, Pelletier, Piatek,
    Pratt, Prescott, Quigley, Ransom, Redmond, Riggs, Romero, Rourke, Rowe, Sadowski, Santos, Schaefer, Shepherd, Sikorski, Skinner, Slade, Sorensen,
    Spencer, Stafford, Strickland, Swanson, Sweeney, Talbot, Terrell, Thornton, Torres, Trujillo, Vaughn, Wagner, Warner, Weaver, Whitaker, Whitman, Wilder,
    Winslow, Zielinski`),
  de: words(`Müller, Schmidt, Schneider, Fischer, Weber, Meyer, Wagner, Becker, Schulz, Hoffmann, Koch, Bauer, Richter, Klein, Wolf, Schröder,
    Neumann, Schwarz, Zimmermann, Braun, Krüger, Hofmann, Hartmann, Lange, Krause, Lehmann, Köhler, Maier, Walter, Huber, Kaiser, Fuchs, Peters, Lang,
    Scholz, Möller, Weiss, Jung, Hahn, Vogel, Friedrich, Keller, Günther, Frank, Berger, Winkler, Roth, Beck, Lorenz, Baumann, Franke, Albrecht, Schuster,
    Simon, Ludwig, Böhm, Winter, Kraus, Martin, Schumacher, Krämer, Vogt, Stein, Jäger, Otto, Sommer, Gross, Seidel, Heinrich, Brandt, Haas, Schreiber,
    Graf, Dietrich, Ziegler, Kuhn, Kühn, Pohl, Engel, Horn, Busch, Bergmann, Thomas, Voigt, Sauer, Arnold, Wolff, Pfeiffer, Kowalke, Nowak, Janssen,
    Petersen, Lindner, Reuter, Wirth, Steiner, Moser, Gruber, Adler, Ahrens, Auer, Bader, Barth, Behrens, Bender, Berndt, Binder, Blum, Bock, Brenner,
    Brückner, Buchholz, Christ, Conrad, Decker, Diehl, Döring, Ebert, Eder, Ehlers, Eichhorn, Erdmann, Falk, Feldmann, Fiedler, Fink, Förster, Freitag, Fritsch,
    Geiger, Gerlach, Götz, Grimm, Hagen, Hansen, Harms, Hein, Heller, Hempel, Henning, Herzog, Hinrichs, Hoppe, Jacobs, Jahn, Jansen, Kern, Kessler, Kirchner,
    Knoll, Köster, Kramer, Kunze, Langer, Lohmann, Marx, Mayer, Menzel, Metzger, Nagel, Naumann, Neubauer, Noack, Opitz, Paul, Preuss, Raabe, Rausch,
    Reimann, Reinhardt, Riedel, Ritter, Rose, Rudolph, Sander, Schäfer, Schilling, Schlüter, Schramm, Schulte, Schütz, Siebert, Singer, Stark, Stahl, Stephan,
    Straub, Thiel, Ullrich, Unger, Urban, Wegner, Weigel, Wendt, Wenzel, Werner, Westphal, Wiese, Wilke, Zander`),
  su: words(`Ivanov, Smirnov, Kuznetsov, Popov, Vasiliev, Petrov, Sokolov, Mikhailov, Novikov, Fedorov, Morozov, Volkov, Alekseev, Lebedev, Semyonov,
    Yegorov, Pavlov, Kozlov, Stepanov, Nikolaev, Orlov, Andreev, Makarov, Nikitin, Zakharov, Shevchenko, Kovalenko, Bondarenko, Tkachenko, Kravchenko,
    Melnyk, Gusev, Belov, Tarasov, Romanenko, Savchenko, Abramov, Afanasiev, Akimov, Aksyonov, Antonov, Artemiev, Baranov, Belousov, Bogdanov, Bondar,
    Borisov, Boyko, Bykov, Chernov, Danilov, Davydov, Demchenko, Denisov, Didenko, Dorofeev, Drozdov, Dyachenko, Filatov, Filippov, Frolov, Gavrilov, Gerasimov,
    Golubev, Goncharenko, Gorbunov, Grigoriev, Gromov, Hrytsenko, Ilyin, Isaev, Kalinin, Karpenko, Kazakov, Kirillov, Klimenko, Kolesnik, Komarov, Kondratiev,
    Korolenko, Kostenko, Kotov, Kryvenko, Kudryavtsev, Kulikov, Lazarev, Litvinenko, Loginov, Lysenko, Maksimov, Marchenko, Markov, Matveev, Medvedev, Moroz,
    Nesterov, Nosov, Oliynyk, Osipov, Panchenko, Ponomarenko, Potapov, Prokofiev, Prokopenko, Rodionov, Rudenko, Ryabov, Safonov, Saveliev, Semenko, Sergeev,
    Shapoval, Sidorov, Soloviev, Tereshchenko, Timofeev, Titov, Tretyakov, Trofimov, Tsvetkov, Ustinov, Vinogradov, Vlasenko, Voronin, Yakovenko, Yermakov,
    Yurchenko, Zaichenko, Zimin, Zinchenko, Zotov`),
};

/** The Red Army of 1944 spoke many languages. Names that belong together stay together. */
const others: Partial<Record<Nation, { first: string[]; last: string[] }[]>> = {
  su: [
    { first: words('Rashid, Akhmed, Timur, Rustam, Marat, Ildar, Yusuf, Murat, Nurlan, Ermek, Alisher, Farid, Kamil, Bakhyt'),
      last: words(`Akhmetov, Yusupov, Karimov, Rakhimov, Ibragimov, Khasanov, Safin, Galiev, Nurmukhamedov, Abdullaev, Tursunov, Ismailov, Mukhametov, Sadykov, Umarov, Zakirov, Bekov, Suleimenov,
        Kasymov, Valiev, Gareev, Omarov`) },
    { first: words('Giorgi, Levan, Irakli, Vakhtang, Aram, Ashot, Hayk, Suren'),
      last: words('Kobakhidze, Lomidze, Beridze, Kapanadze, Gelashvili, Tsiklauri, Petrosyan, Sarkisyan, Grigoryan, Hakobyan, Avetisyan, Mkrtchyan, Vardanyan, Maisuradze, Chkheidze, Gogoladze, Manukyan, Oganesyan') },
  ],
};

/**
 * Always two draws, whatever comes out. Two teams with a different number (from 0 to 15) never get the same full name, so that a company does not have two
 * men called Aleksei Nikolaev.
 */
export function fullName(nation: Nation, rng: Rng, team: number): string {
  const groups = [{ first: firstNames[nation], last: lastNames[nation] }, ...(others[nation] ?? [])];
  let i = Math.floor(rng.next() * groups.reduce((n, g) => n + g.first.length, 0));
  const roll = rng.next();
  for (const g of groups) {
    if (i < g.first.length) {
      let k = Math.floor(roll * g.last.length);
      for (let n = 0; n < g.last.length && (i + k) % 16 !== team % 16; n++) k = (k + 1) % g.last.length;
      return `${g.first[i]!} ${g.last[k]!}`;
    }
    i -= g.first.length;
  }
  return `${firstNames[nation][0]!} ${lastNames[nation][0]!}`;
}

export const homes: Record<Nation, string[]> = {
  us: words(`Brooklyn, Pittsburgh, Scranton, Cleveland, Toledo, Detroit, Milwaukee, Duluth, Fargo, Omaha, Wichita, Tulsa, Dallas, El Paso, Santa Fe, Denver,
    Salt Lake City, Boise, Spokane, Tacoma, Fresno, San Diego, Baton Rouge, Mobile, Macon, Knoxville, Louisville, Roanoke, Baltimore, Trenton, Newark,
    Hartford, Worcester, Lowell, Bangor, Burlington, Buffalo, Erie, Akron, Peoria, Dubuque, Joplin, Little Rock, Tupelo, Charleston, Savannah, San Antonio,
    Amarillo, Cheyenne, Butte`),
  de: words(`Hamburg, Bremen, Lübeck, Kiel, Rostock, Stettin, Danzig, Königsberg, Breslau, Posen, Berlin, Magdeburg, Halle, Leipzig, Dresden, Chemnitz,
    Erfurt, Kassel, Göttingen, Hannover, Bielefeld, Münster, Dortmund, Essen, Duisburg, Köln, Aachen, Koblenz, Trier, Mainz, Mannheim, Karlsruhe, Freiburg,
    Stuttgart, Ulm, Augsburg, München, Regensburg, Nürnberg, Würzburg, Bayreuth, Linz, Graz, Wien, Salzburg, Innsbruck, Görlitz, Allenstein`),
  su: words(`Moscow, Tula, Ryazan, Gorky, Kazan, Saratov, Stalingrad, Rostov, Voronezh, Kursk, Orel, Smolensk, Leningrad, Vologda, Sverdlovsk, Omsk,
    Novosibirsk, Tashkent, Alma-Ata, Baku, Tbilisi, Kharkov, Poltava, Kiev, Zhitomir, Vinnitsa, Dnepropetrovsk, Minsk`),
};

export const ranks: Record<Nation, { company: string; platoon: string; squad: string; assistant: string; old: string; man: string }> = {
  us: { company: 'Captain', platoon: 'Lieutenant', squad: 'Sergeant', assistant: 'Corporal', old: 'Private First Class', man: 'Private' },
  de: { company: 'Hauptmann', platoon: 'Leutnant', squad: 'Unteroffizier', assistant: 'Obergefreiter', old: 'Gefreiter', man: 'Grenadier' },
  su: { company: 'Captain', platoon: 'Lieutenant', squad: 'Sergeant', assistant: 'Corporal', old: 'Yefreytor', man: 'Krasnoarmeyets' },
};
