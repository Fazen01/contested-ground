import type { Nation } from '../../shared/index.ts';

/** Ordinary names of the time, put together at random. No real person is meant. */
const words = (text: string): string[] => text.trim().split(/\s*,\s*/);

export const firstNames: Record<Nation, string[]> = {
  us: words(`James, Robert, John, William, Richard, Charles, George, Joseph, Edward, Thomas, Donald, Frank, Harold, Paul, Raymond, Walter, Jack,
    Henry, Kenneth, Arthur, Albert, Harry, Ralph, Eugene, Howard, Carl, Louis, Clarence, Earl, Roy, Fred, Joe, Francis, Lawrence, Herbert, Leonard,
    Ernest, Stanley, Anthony, Alfred, Samuel, Bernard, Leo, Norman, Melvin, Vincent, Lloyd, Warren, Leroy, Clifford, Theodore, Russell, Marvin, Gordon,
    Lester, Cecil, Floyd, Chester, Elmer, Vernon`),
  de: words(`Hans, Karl, Heinz, Werner, Kurt, Günter, Helmut, Horst, Gerhard, Walter, Herbert, Rudolf, Willi, Otto, Ernst, Fritz, Erich, Paul,
    Friedrich, Josef, Franz, Georg, Alfred, Hermann, Siegfried, Rolf, Johann, Heinrich, Wolfgang, Klaus, Erwin, Alois, Max, Richard, Bruno, Emil,
    Anton, Konrad, Dieter, Manfred, Egon, Theo, Martin, Ludwig, Reinhard, Albert, Lothar, Gustav, Arno, Bernhard`),
  su: words(`Ivan, Nikolai, Aleksandr, Vasily, Mikhail, Pyotr, Aleksei, Dmitry, Sergei, Pavel, Andrei, Grigory, Fyodor, Viktor, Boris, Yakov, Stepan,
    Konstantin, Anatoly, Semyon, Leonid, Taras, Mykola, Rashid, Akhmed, Timur, Yegor, Ilya, Maksim, Kuzma`),
};

export const lastNames: Record<Nation, string[]> = {
  us: words(`Miller, Baker, Kowalski, Novak, Russo, Olson, Peterson, Hughes, Bennett, Murphy, Sullivan, Romano, Schultz, Hansen, Walker, Carter,
    Reynolds, Fisher, Greene, Bailey, Harper, Dawson, Mercer, Whitfield, Doyle, Quinn, Gallagher, Kaminski, Petrov, Lindqvist, Larsen, Moretti, Costa,
    Esposito, Garcia, Martinez, Ortega, Begay, Thompson, Perkins, Webb, Tucker, Crawford, Boone, Hollis, Pruitt, Lambert, Fontaine, Boudreaux, Tate,
    Haskins, Keller, Vogel, Weiss, Goldberg, Rosen, Feldman, Chapman, Burke, Nolan, Reilly, Conway, Briggs, Stokes, Hatcher, Mullins, Coleman, Barrett,
    Ferris, Jarvis, Kirby, Lowell, Marsh, Neal, Osborne, Pike, Ramsey, Sawyer, Trent, Underhill, Vance, Wyatt, Yates, Zeller, Dombrowski, Hruska,
    Jensen, Kemp, Lyons, McBride, McCabe, Nash, Pagano, Rizzo, Sandoval, Tobin, Upton, Varga, Wozniak`),
  de: words(`Müller, Schmidt, Schneider, Fischer, Weber, Meyer, Wagner, Becker, Schulz, Hoffmann, Koch, Bauer, Richter, Klein, Wolf, Schröder,
    Neumann, Schwarz, Zimmermann, Braun, Krüger, Hofmann, Hartmann, Lange, Krause, Lehmann, Köhler, Maier, Walter, Huber, Kaiser, Fuchs, Peters, Lang,
    Scholz, Möller, Weiss, Jung, Hahn, Vogel, Friedrich, Keller, Günther, Frank, Berger, Winkler, Roth, Beck, Lorenz, Baumann, Franke, Albrecht, Schuster,
    Simon, Ludwig, Böhm, Winter, Kraus, Martin, Schumacher, Krämer, Vogt, Stein, Jäger, Otto, Sommer, Gross, Seidel, Heinrich, Brandt, Haas, Schreiber,
    Graf, Dietrich, Ziegler, Kuhn, Kühn, Pohl, Engel, Horn, Busch, Bergmann, Thomas, Voigt, Sauer, Arnold, Wolff, Pfeiffer, Kowalke, Nowak, Janssen,
    Petersen, Lindner, Reuter, Wirth, Steiner, Moser, Gruber`),
  su: words(`Ivanov, Smirnov, Kuznetsov, Popov, Vasiliev, Petrov, Sokolov, Mikhailov, Novikov, Fedorov, Morozov, Volkov, Alekseev, Lebedev, Semyonov,
    Yegorov, Pavlov, Kozlov, Stepanov, Nikolaev, Orlov, Andreev, Makarov, Nikitin, Zakharov, Shevchenko, Kovalenko, Bondarenko, Tkachenko, Kravchenko,
    Melnyk, Akhmetov, Yusupov, Karimov, Gusev, Belov, Tarasov, Zhukovsky, Romanenko, Savchenko`),
};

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
