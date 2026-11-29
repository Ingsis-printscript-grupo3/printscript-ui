import {Alert, Autocomplete, Box, Button, Divider, TextField, Typography} from "@mui/material";
import {ModalWrapper} from "../common/ModalWrapper.tsx";
import {useGetUsers} from "../../utils/queries.tsx";
import {useEffect, useState} from "react";
import {User} from "../../utils/users.ts";

type ShareSnippetModalProps = {
  open: boolean
  onClose: () => void
  onShare: (userId: string) => void
  loading: boolean
}
export const ShareSnippetModal = (props: ShareSnippetModalProps) => {
  const {open, onClose, onShare, loading} = props
  const [name, setName] = useState("")
  const [debouncedName, setDebouncedName] = useState("")
  // las paginas empiezan en 0. Solo se busca con el modal abierto
  const {data, isFetching, error} = useGetUsers(debouncedName, 0, 5, open)
  const [selectedUser, setSelectedUser] = useState<User | undefined>()
  // mientras corre la espera, lo que hay es la busqueda anterior: mostrarla dejaria elegir a alguien que no
  // coincide con lo escrito y compartirle el snippet
  const searchPending = name !== debouncedName

  // espera a que se deje de tipear para no pegarle al back con cada letra. El kit traia 3 s, que se sentia
  // como si el buscador no anduviera; 500 ms alcanza para juntar lo tipeado y responde enseguida
  useEffect(() => {
    const getData = setTimeout(() => {
      setDebouncedName(name)
    }, 500)
    return () => clearTimeout(getData)
  }, [name])

  function handleSelectUser(newValue: User | null) {
    setSelectedUser(newValue ?? undefined)
  }

  return (
      <ModalWrapper open={open} onClose={onClose}>
        <Typography variant={"h5"}>Share your snippet</Typography>
        <Divider/>
        <Box mt={2}>
          {error && <Alert severity={"error"} sx={{mb: 2}}>Could not search users: {error.message}</Alert>}
          <Autocomplete
              // el test de Cypress de la catedra busca el campo por este id, que antes generaba MUI solo
              id={":rl:"}
              renderInput={(params) => <TextField {...params} label="Type the user's name"/>}
              options={searchPending ? [] : data?.users ?? []}
              isOptionEqualToValue={(option, value) =>
                  option.id === value.id
              }
              getOptionLabel={(option) => option.name}
              // el back ya filtro por email, nombre y nickname. Sin esto MUI vuelve a filtrar solo por el
              // nombre que muestra, y buscar por email esconde al usuario que el back si encontro
              filterOptions={(options) => options}
              loading={isFetching || searchPending}
              value={selectedUser ?? null}
              onInputChange={(_: unknown, newValue: string) => setName(newValue)}
              onChange={(_: unknown, newValue: User | null) => handleSelectUser(newValue)}
          />
          <Box mt={4} display={"flex"} width={"100%"} justifyContent={"flex-end"}>
            <Button onClick={onClose} variant={"outlined"}>Cancel</Button>
            <Button disabled={!selectedUser || loading} onClick={() => selectedUser && onShare(selectedUser?.id)} sx={{marginLeft: 2}} variant={"contained"}>Share</Button>
          </Box>
        </Box>
      </ModalWrapper>
  )
}
