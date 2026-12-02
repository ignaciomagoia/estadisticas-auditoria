import { SHIFT_CODES, type ShiftCode, type ShiftMember, type ShiftRoster } from '../domain/shift-types';
import { normalizePersonName } from '../utils/normalize-person-name';

// Nómina "NOMINA POR TURNO 11-11-26 auditorias".
const NAMES_BY_SHIFT: Record<ShiftCode, readonly string[]> = {
  A: [
    'DEPRETIS Micaela', 'ROCHELLI Sofia', 'IGLESIAS Leandro Agustin', 'QUINTERO BOLLERO Morena', 'CRIADO María José', 'OCHOA Sasha', 'LEDEZMA LOPEZ Agostina', 'HERRERA Virginia', 'AMAYA AGUSTINA', 'AGUIRRE Erika Nahir', 'BASUALDO Macarena', 'ROSALES Lisandro', 'GOROSITO CABRERA Noelia', 'OJEDA Florencia Micaela', 'JUAREZ Deborah', 'DAGA GOMEZ Valentina', 'ROMERO Brenda Rocio', 'GUZMAN SANTIAGO', 'ZALAZAR TORRES Pilar Agustina', 'TORRES Melisa', 'BONALDI Melisa', 'DIAZ Gabriel Oscar', 'ROSSO Florencia', 'JAIME Leonela', 'FERREYRA Leonel Hernan',
  ],
  B: [
    'DOMINGUEZ Carla', 'GONZALEZ Nicolas', 'FUENTES DALESSIA Hernan', 'CHAZARRETA Josué', 'ROMERO Lucia', 'ALTAMIRANO DE SOISA Joaquin', 'MARTINEZ Nicolle', 'ESQUIVEL Juan Cruz', 'PERALTA Wanda', 'RAMIREZ CEBALLOS Jazmín', 'BUSTOS PEREZ Alex', 'NACIF Marcelo Elías', 'ULIARTE HEREDIA NICOLAS', 'REYNOSO JULIETA', 'SORIA Lorena', 'YBAÑEZ Estefania del Valle', 'SUAREZ Celeste', 'UNAMUNU MANSILLA Luisana', 'CABRAL Francisco', 'FERREYRA Rocío', 'PAZ Delfina Sol', 'NIETO Luz', 'FUENTECILLA Rocio', 'RIVAROLA Julieta', 'TACCHI Maria Natalia', 'LOPEZ Alma Luz',
  ],
  C: [
    'LOPEZ SANTORO Juan', 'RODRIGUEZ Mariana', 'VIDART Rocio', 'LUJAN Natalia', 'AGUILAR Gabriel', 'TOLEDO Morena', 'PINO JUAREZ Luciano Agustin', 'FRIAS PINO Ian', 'FERNANDEZ Tomas', 'MASUCCI Valentina Antonela', 'MOISES Pablo', 'PALMIERI TEJEDA Valentina', 'JABOUR Sofia', 'DIAZ ROMERO Agustin', 'CANUT Gonzalo Joaquin', 'MATRANGULO Mayra', 'JABOUR Maria Belen', 'OCAÑO Debora Ivon', 'MURUA Gaston Nicolas', 'GOMEZ Martina', 'OLMEDO Micaela Regina', 'GONZALEZ GIORDANO Sofía', 'BAIGORRIA Luis', 'ORIONI Jazmin', 'FARIAS Noelia', 'VARELA Ana Lourdes', 'SHOLE Rocio', 'PEREYRA Natalia Evelyn', 'SANCHEZ Maria Belén',
  ],
  D: [
    'GIMENEZ Mariana', 'MONTOYA Florencia', 'CAROLLO Antonella', 'NUÑEZ SAIEVA Guadalupe', 'MERLO Dan Ivan', 'OCAÑA Maico Alejandro', 'CENTENO Franco Yoel', 'GUZMAN FORNEROD Martina', 'LEDEZMA Mia', 'DI FRANCESCA Antonella', 'MARINO Ignacio', 'ALBA Santiago Matias', 'MOTA Antonella', 'ZAMORANO Dahyana del Valle', 'ZAMUS ISMAEL', 'PONCE Wilda', 'CUEVAS Antonella Fernanda', 'BARRAZA Victoria Alejandra', 'ROSA Malena Valentina', 'QUINTEROS Milena Tiziana', 'SOSA Veronica', 'MARTINEZ Joaquin Andres', 'GIGENA Pamela', 'ACOSTA Mateo', 'RAMOS Cintia Analia del Milagro', 'ROSSO Carolina', 'GOMEZ Ana Candela', 'NIEVAS GOMES Guadalupe', 'PATIÑO Mayco', 'MARQUEZ Valeria', 'GERLERO Valentina', 'VALOR Abigail Micaela',
  ],
  E: [
    'MARESU Anahi', 'OCHOA Ruben', 'VARELA Yesica Belen', 'MARTINEZ Bruno Noe', 'MORETTA Romina', 'CLAUSICH Agustina Selene', 'ANTUNEZ Luciana Magali', 'MOYANO Melania Ruth', 'MALDONADO Sol', 'CHIARAVIGLIO Lautaro', 'HERNANDEZ Joaquin', 'RODRIGUEZ HURTADO Angeles', 'VAZQUEZ Victor Alejandro', 'LOPEZ Mariela Carla', 'AGUIRRE Julieta', 'QUEVEDO Camila', 'MONTAÑO Alexander Rodrigo', 'VEGA Yamila Andrea', 'BARRIONUEVO Facundo', 'CABRAL Agostina Elizabeth', 'FARIAS QUINTEROS NANCY', 'GONZALEZ Daniela', 'OVIEDO Milagros', 'ABREGO ESPINOZA Yazmin Oriana', 'BARRIONUEVO Franco',
  ],
  F: [
    'DAMARIS Belen', 'MORENO Walter Omar', 'AGUIRRE Jose Gabriel', 'CHINGOLO Alma Valentina', 'ESCUDERO Lara Michelle', 'LAZARTE Pablo', 'BARRERA Elodina', 'OLIVERA Alan Victor', 'MANSUTTI Daiana', 'LOPEZ Yesica Andrea', 'RIBAUDO Sergio', 'ARAYA Noelia Alejandra', 'GUTIERREZ Nicolle', 'REPISO Santiago', 'CORREA Mayra Antonella', 'ESCALZO Paola Ines', 'CHAVEZ MILAN Antonella', 'BOSIO David Hector', 'BAIGORRIA Delia Susana', 'TORRES LEDEZMA Martina Sofia', 'LEIVA Isabel del Valle', 'GOMEZ MONDEL Benjamin', 'PEREZ Carla', 'ALBARO Julian', 'GATICA Barbara Mayra', 'ACOSTA Abril Azul', 'DIAZ María Fernanda', 'MOLINA Dafne Aylen', 'FARIAS Dante Ismael', 'SEGURA Nadia Rocio', 'BUSTAMANTE Luca', 'CASTRO CROWDER LARA', 'GUTIERREZ Erica Rocio', 'ROLDAN Constanza Lourdes', 'ARREGUEZ COSTA Malena',
  ],
  GL: [],
};

export const NOVEMBER_2026_OPERATOR_SHIFTS: Record<string, ShiftCode> = Object.fromEntries(
  SHIFT_CODES.flatMap((shift) => NAMES_BY_SHIFT[shift].map((name) => [name, shift])),
) as Record<string, ShiftCode>;

// Operadores auditados que no figuran en la nómina recibida; turnos confirmados.
Object.assign(NOVEMBER_2026_OPERATOR_SHIFTS, {
  'Paula Podboraczynski': 'E',
  'Veronica Paz': 'D',
  'Nahuel Ribaudo': 'F',
  'Agustin Lazarte': 'E',
  'Pablo Azize': 'C',
  'Tiziana Martinez': 'B',
  'Valeria Rodriguez': 'E',
  'Valentina Herrera': 'A',
  'Gabriela Rojas': 'A',
  'Oriana Moyano': 'B',
  'Camila Ramo': 'D',
} satisfies Record<string, ShiftCode>);

export const getNovember2026ShiftMembers = (): ShiftMember[] =>
  Object.entries(NOVEMBER_2026_OPERATOR_SHIFTS).map(([originalName, shift]) => ({
    originalName,
    normalizedName: normalizePersonName(originalName),
    shift,
  }));

export const getNovember2026ShiftRoster = (): ShiftRoster => ({
  members: getNovember2026ShiftMembers(),
});
